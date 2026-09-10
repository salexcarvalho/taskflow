from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.board import BoardColumn
from app.models.task import Task
from app.models.testing import TaskTestMetadata, TestModule
from app.models.user import User
from app.schemas.testing import (
    build_metadata_response,
    TestImportRequest,
    TestImportRunResponse,
    TestImportUploadResponse,
    TestModuleResponse,
    TestProgressResponse,
    TestScenarioTaskResponse,
)
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    resolve_workspace_id,
)
from app.services.test_report_service import render_coverage_pdf
from app.services.test_scenario_service import (
    TEST_RESULT_LABELS,
    aggregate_test_progress,
    get_last_import_run,
    import_directory,
    list_test_modules,
    resolve_scenarios_directory,
)

router = APIRouter(tags=["test-scenarios"])

WorkspaceIdParam = Annotated[Optional[int], Query(default=None, ge=1)]


@router.get("/test-modules", response_model=list[TestModuleResponse])
def list_modules(
    workspace_id: Optional[int] = Query(default=None, ge=1),
    app: Optional[str] = None,
    priority: Optional[str] = None,
    e2e_coverage: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "test_scenario", "read")

    rows = list_test_modules(
        db,
        resolved_workspace_id,
        app=app,
        priority=priority,
        e2e_coverage=e2e_coverage,
        search=search,
    )
    return [
        TestModuleResponse(
            **{
                column.name: getattr(module, column.name)
                for column in module.__table__.columns
            },
            scenario_counts=counts,
            total_scenarios=sum(counts.values()),
        )
        for module, counts in rows
    ]

@router.get(
    "/test-modules/{module_key}/tasks",
    response_model=list[TestScenarioTaskResponse],
)
def list_module_tasks(
    module_key: str,
    workspace_id: Optional[int] = Query(default=None, ge=1),
    result: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "test_scenario", "read")

    module = (
        db.query(TestModule)
        .filter(
            TestModule.workspace_id == resolved_workspace_id,
            TestModule.key == module_key,
        )
        .first()
    )
    if module is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Módulo de teste não encontrado",
        )

    query = (
        db.query(Task, TaskTestMetadata, BoardColumn)
        .join(TaskTestMetadata, TaskTestMetadata.task_id == Task.id)
        .outerjoin(BoardColumn, BoardColumn.id == Task.column_id)
        .filter(
            TaskTestMetadata.test_module_id == module.id,
            Task.deleted_at.is_(None),
        )
    )
    if result:
        query = query.filter(TaskTestMetadata.result == result)
    if category:
        query = query.filter(TaskTestMetadata.category == category)

    rows = query.order_by(TaskTestMetadata.scenario_key).all()
    return [
        TestScenarioTaskResponse(
            id=task.id,
            title=task.title,
            description=task.description,
            board_id=task.board_id,
            column_id=task.column_id,
            column_name=column.name if column else None,
            status=task.status,
            priority=task.priority,
            assignee_id=task.assignee_id,
            assignee_name=task.assignee_name,
            updated_at=task.updated_at,
            test=build_metadata_response(metadata, module),
        )
        for task, metadata, column in rows
    ]

@router.get("/test-runs", response_model=TestProgressResponse)
def get_test_progress(
    workspace_id: Optional[int] = Query(default=None, ge=1),
    app: Optional[str] = None,
    priority: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "test_scenario", "read")

    progress = aggregate_test_progress(
        db, resolved_workspace_id, app=app, priority=priority
    )
    last_run = get_last_import_run(db, resolved_workspace_id)
    return TestProgressResponse(
        **progress,
        result_labels=dict(TEST_RESULT_LABELS),
        last_import=(
            TestImportRunResponse.model_validate(last_run) if last_run else None
        ),
    )

@router.get("/test-runs/report.pdf")
def download_coverage_report(
    workspace_id: Optional[int] = Query(default=None, ge=1),
    app: Optional[str] = None,
    priority: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "test_scenario", "read")

    progress = aggregate_test_progress(
        db, resolved_workspace_id, app=app, priority=priority
    )
    modules = list_test_modules(db, resolved_workspace_id, app=app, priority=priority)
    pdf_bytes = render_coverage_pdf(progress=progress, modules=modules)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="cobertura-testes.pdf"'
        },
    )

@router.post("/test-runs/import", response_model=TestImportUploadResponse)
def run_import(
    payload: TestImportRequest,
    workspace_id: Optional[int] = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    """Importa cenários de um subdiretório de `TEST_SCENARIOS_ROOT`.

    `payload.directory` é sempre relativo a essa raiz — a rota nunca aceita
    caminho absoluto do cliente, para que um admin de tenant não consiga
    transformar arquivos arbitrários do host em tasks do próprio workspace.
    O caminho recomendado continua sendo o script CLI
    (`scripts/import_test_scenarios.py`), que roda na máquina do operador.
    """
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "test_scenario", "import")

    directory = resolve_scenarios_directory(payload.directory)
    summary, run = import_directory(
        db,
        workspace_id=resolved_workspace_id,
        board_id=payload.board_id,
        reporter_id=current_user.id,
        directory=directory,
        project_id=payload.project_id,
        dry_run=payload.dry_run,
        source_label=payload.directory or ".",
    )
    return TestImportUploadResponse(
        summary={
            "modules_touched": summary.modules_touched,
            "tasks_created": summary.tasks_created,
            "tasks_updated": summary.tasks_updated,
            "tasks_skipped": summary.tasks_skipped,
            "processed_files": summary.processed_files,
            "errors": summary.errors,
            "dry_run": payload.dry_run,
        },
        run=TestImportRunResponse.model_validate(run) if run else None,
    )
