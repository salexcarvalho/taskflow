"""Tests for the test-scenario module: parser, idempotent import and results."""

import pytest
from fastapi import HTTPException

from app.models.board import Board, BoardColumn
from app.models.task import Task, TaskHistory
from app.models.testing import TaskTestMetadata, TestImportRun, TestModule
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.services.auth_service import get_password_hash
from app.services.test_scenario_service import (
    aggregate_test_progress,
    collect_markdown_files,
    import_directory,
    list_test_modules,
    normalize_result,
    parse_scenario_markdown,
    set_test_result,
)


# ── Fixtures ─────────────────────────────────────────────────────────────────

SAMPLE_MD = """# Cenários de Teste — Login

> App: gestao
> Rota(s): /login
> Spec relacionada: —
> E2e Playwright existente: gestao/e2e/01-login.spec.ts
> Perfis relevantes: todos

## Resumo
| ID | Título | Categoria | Prioridade | Status |
|---|---|---|---|---|
| G-01-01 | Login com credenciais válidas | Caminho feliz | P0 | Não iniciado |
| G-01-02 | Login com senha incorreta | Validação | P0 | Não iniciado |

## G-01-01 — Login com credenciais válidas
```gherkin
Dado que estou na tela de login
Quando informo e-mail e senha válidos de um usuário admin
E clico em "Entrar"
Então sou redirecionado pro dashboard do meu perfil
```

**Dados de teste**
admin@acme.com / Taskflow123!

## G-01-02 — Login com senha incorreta
```gherkin
Dado que estou na tela de login
Quando informo um e-mail válido e uma senha errada
Então vejo a mensagem "Credenciais inválidas"
```
"""

SECOND_MD = """# Cenários de Teste — Dashboard

> App: manager
> Rota(s): /dashboard
> E2e Playwright existente: —
> Perfis relevantes: admin
> Prioridade: P1

## Resumo
| ID | Título | Categoria | Prioridade | Status |
|---|---|---|---|---|
| MG-04-01 | Cards carregam com dados do mês | Caminho feliz | P1 | Não iniciado |

## MG-04-01 — Cards carregam com dados do mês
```gherkin
Dado que estou logado como admin
Quando abro /dashboard
Então vejo os cards preenchidos com os dados do mês corrente
```
"""


def make_user(db, email, name="Tester", role="member"):
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("Test1234!"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner, slug="ws-tests"):
    workspace = Workspace(
        name=f"WS {slug}", slug=slug, owner_id=owner.id, is_active=1
    )
    db.add(workspace)
    db.commit()
    db.refresh(workspace)
    db.add(
        WorkspaceMember(
            workspace_id=workspace.id,
            user_id=owner.id,
            role=MemberRole.OWNER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db.commit()
    return workspace


def make_test_board(db, workspace, owner):
    board = Board(name="Testes", workspace_id=workspace.id, owner_id=owner.id)
    db.add(board)
    db.commit()
    db.refresh(board)
    for position, (name, status_value) in enumerate(
        [("A Fazer", "open"), ("Testando", "in_progress"), ("Concluído", "done")]
    ):
        db.add(
            BoardColumn(
                board_id=board.id, name=name, position=position, status=status_value
            )
        )
    db.commit()
    return board


@pytest.fixture()
def scenario_context(db_session, tmp_path):
    owner = make_user(db_session, "owner@tests.com", "Owner", role="admin")
    workspace = make_workspace(db_session, owner)
    board = make_test_board(db_session, workspace, owner)

    specs_dir = tmp_path / "specs" / "tests"
    (specs_dir / "gestao").mkdir(parents=True)
    (specs_dir / "gestao" / "auth-login-tests.md").write_text(
        SAMPLE_MD, encoding="utf-8"
    )
    (specs_dir / "_template-cenario.md").write_text(SAMPLE_MD, encoding="utf-8")

    return {
        "db": db_session,
        "owner": owner,
        "workspace": workspace,
        "board": board,
        "dir": specs_dir,
    }


def run_import(context, **overrides):
    return import_directory(
        context["db"],
        workspace_id=context["workspace"].id,
        board_id=context["board"].id,
        reporter_id=context["owner"].id,
        directory=context["dir"],
        **overrides,
    )


# ── Parser ───────────────────────────────────────────────────────────────────


def test_parse_reads_header_summary_and_gherkin():
    module = parse_scenario_markdown(SAMPLE_MD, source_file="gestao/auth-login-tests.md")

    assert module.key == "G-01"
    assert module.name == "Login"
    assert module.app == "gestao"
    assert module.route == "/login"
    assert module.profiles == "todos"
    assert module.priority == "P0"
    # spec "—" é marcador de vazio, não valor.
    assert module.spec_ref is None
    assert module.source_file == "gestao/auth-login-tests.md"

    assert [s.scenario_key for s in module.scenarios] == ["G-01-01", "G-01-02"]
    first = module.scenarios[0]
    assert first.title == "Login com credenciais válidas"
    assert first.category == "Caminho feliz"
    assert first.gherkin.startswith("Dado que estou na tela de login")
    assert 'E clico em "Entrar"' in first.gherkin
    assert "```" not in first.gherkin
    assert first.test_data == "admin@acme.com / Taskflow123!"


def test_parse_infers_e2e_coverage_from_playwright_line():
    assert parse_scenario_markdown(SAMPLE_MD).e2e_coverage == "dedicada"
    assert parse_scenario_markdown(SECOND_MD).e2e_coverage == "nenhuma"


def test_parse_rejects_file_without_scenarios():
    with pytest.raises(ValueError, match="Nenhum cenário"):
        parse_scenario_markdown("# Cenários de Teste — Vazio\n\n> App: gestao\n")


def test_parse_rejects_file_without_title():
    with pytest.raises(ValueError, match="sem título"):
        parse_scenario_markdown("## G-01-01 — Algo\n```gherkin\nDado\n```\n")


def test_parse_rejects_mixed_module_keys():
    content = (
        "# Cenários de Teste — Misto\n\n"
        "## G-01-01 — A\n```gherkin\nDado A\n```\n\n"
        "## S-11-01 — B\n```gherkin\nDado B\n```\n"
    )
    with pytest.raises(ValueError, match="derivar a chave do módulo"):
        parse_scenario_markdown(content)


def test_normalize_result_accepts_labels_and_keys():
    assert normalize_result("Não iniciado") == "not_started"
    assert normalize_result("passou") == "passed"
    assert normalize_result("passed") == "passed"
    assert normalize_result("Bloqueado") == "blocked"
    assert normalize_result("qualquer coisa") is None


def test_collect_markdown_files_skips_underscore_templates(scenario_context):
    files = collect_markdown_files(scenario_context["dir"])
    assert [f.name for f in files] == ["auth-login-tests.md"]


# ── Importação ───────────────────────────────────────────────────────────────


def test_import_creates_one_task_per_scenario(scenario_context):
    db = scenario_context["db"]
    summary, run = run_import(scenario_context)

    assert summary.tasks_created == 2
    assert summary.tasks_updated == 0
    assert summary.modules_touched == 1
    assert summary.errors == []
    assert summary.processed_files == ["gestao/auth-login-tests.md"]

    module = db.query(TestModule).one()
    assert module.key == "G-01"
    assert module.workspace_id == scenario_context["workspace"].id

    tasks = db.query(Task).order_by(Task.id).all()
    assert [t.title for t in tasks] == [
        "[G-01] Login com credenciais válidas",
        "[G-01] Login com senha incorreta",
    ]
    # P0 do módulo vira prioridade nativa da task.
    assert {t.priority for t in tasks} == {"critical"}

    first_column = (
        db.query(BoardColumn)
        .filter(BoardColumn.board_id == scenario_context["board"].id)
        .order_by(BoardColumn.position)
        .first()
    )
    assert {t.column_id for t in tasks} == {first_column.id}

    metadata = db.query(TaskTestMetadata).order_by(TaskTestMetadata.scenario_key).all()
    assert [m.scenario_key for m in metadata] == ["G-01-01", "G-01-02"]
    assert {m.result for m in metadata} == {"not_started"}
    assert metadata[0].category == "Caminho feliz"

    assert run is not None
    assert run.tasks_created == 2
    assert db.query(TestImportRun).count() == 1


def test_reimport_is_idempotent(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    summary, _ = run_import(scenario_context)

    assert summary.tasks_created == 0
    assert summary.tasks_updated == 0
    assert summary.tasks_skipped == 2
    assert db.query(Task).count() == 2
    assert db.query(TestModule).count() == 1


def test_reimport_updates_content_but_preserves_result_and_column(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)

    task = db.query(Task).filter(Task.title.contains("credenciais válidas")).one()
    set_test_result(db, task, "failed", scenario_context["owner"].id)
    moved_column_id = task.column_id
    assert db.query(TaskTestMetadata).filter_by(task_id=task.id).one().result == "failed"

    edited = SAMPLE_MD.replace(
        "Login com credenciais válidas", "Login com credenciais válidas (revisado)"
    ).replace("Caminho feliz", "Fluxo principal")
    (scenario_context["dir"] / "gestao" / "auth-login-tests.md").write_text(
        edited, encoding="utf-8"
    )

    summary, _ = run_import(scenario_context)
    assert summary.tasks_updated == 1
    assert summary.tasks_created == 0

    db.refresh(task)
    metadata = db.query(TaskTestMetadata).filter_by(task_id=task.id).one()
    assert task.title == "[G-01] Login com credenciais válidas (revisado)"
    assert metadata.category == "Fluxo principal"
    # Progresso do time sobrevive à reimportação.
    assert metadata.result == "failed"
    assert task.column_id == moved_column_id


def test_import_dry_run_writes_nothing(scenario_context):
    db = scenario_context["db"]
    summary, run = run_import(scenario_context, dry_run=True)

    assert summary.tasks_created == 2
    assert run is None
    assert db.query(Task).count() == 0
    assert db.query(TestModule).count() == 0
    assert db.query(TestImportRun).count() == 0


def test_import_reports_malformed_file_without_aborting(scenario_context):
    db = scenario_context["db"]
    (scenario_context["dir"] / "quebrado.md").write_text(
        "sem titulo nenhum\n", encoding="utf-8"
    )
    summary, _ = run_import(scenario_context)

    assert summary.tasks_created == 2
    assert len(summary.errors) == 1
    assert "quebrado.md" in summary.errors[0]
    assert db.query(Task).count() == 2


def test_import_rejects_board_from_another_workspace(scenario_context):
    db = scenario_context["db"]
    other_owner = make_user(db, "other@tests.com", "Other", role="admin")
    other_workspace = make_workspace(db, other_owner, slug="ws-other")
    other_board = make_test_board(db, other_workspace, other_owner)

    with pytest.raises(HTTPException) as exc:
        import_directory(
            db,
            workspace_id=scenario_context["workspace"].id,
            board_id=other_board.id,
            reporter_id=scenario_context["owner"].id,
            directory=scenario_context["dir"],
        )
    assert exc.value.status_code == 400


def test_scenario_key_is_unique_per_workspace_not_global(scenario_context):
    """O mesmo G-01-01 pode existir em dois workspaces sem colidir."""
    db = scenario_context["db"]
    run_import(scenario_context)

    other_owner = make_user(db, "other@tests.com", "Other", role="admin")
    other_workspace = make_workspace(db, other_owner, slug="ws-other")
    other_board = make_test_board(db, other_workspace, other_owner)

    summary, _ = import_directory(
        db,
        workspace_id=other_workspace.id,
        board_id=other_board.id,
        reporter_id=other_owner.id,
        directory=scenario_context["dir"],
    )
    assert summary.tasks_created == 2
    assert db.query(TaskTestMetadata).filter_by(scenario_key="G-01-01").count() == 2


# ── Resultado + automação ────────────────────────────────────────────────────


def test_terminal_result_moves_task_to_done_column(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    original_column_id = task.column_id

    set_test_result(db, task, "passed", scenario_context["owner"].id)

    done_column = (
        db.query(BoardColumn)
        .filter(
            BoardColumn.board_id == scenario_context["board"].id,
            BoardColumn.name == "Concluído",
        )
        .one()
    )
    db.refresh(task)
    assert task.column_id == done_column.id
    assert task.column_id != original_column_id
    assert task.status == "done"


def test_non_terminal_result_does_not_move_task(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    original_column_id = task.column_id

    set_test_result(db, task, "in_progress", scenario_context["owner"].id)

    db.refresh(task)
    assert task.column_id == original_column_id


def test_auto_move_can_be_disabled(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    original_column_id = task.column_id

    metadata = set_test_result(
        db, task, "passed", scenario_context["owner"].id, auto_move=False
    )

    db.refresh(task)
    assert metadata.result == "passed"
    assert task.column_id == original_column_id


def test_result_change_is_recorded_in_task_history(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()

    set_test_result(db, task, "failed", scenario_context["owner"].id)

    entries = (
        db.query(TaskHistory)
        .filter(TaskHistory.task_id == task.id, TaskHistory.field == "test_result")
        .all()
    )
    assert len(entries) == 1
    assert entries[0].old_value == "not_started"
    assert entries[0].new_value == "failed"
    assert entries[0].user_id == scenario_context["owner"].id


def test_set_result_rejects_unknown_value(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()

    with pytest.raises(HTTPException) as exc:
        set_test_result(db, task, "explodiu", scenario_context["owner"].id)
    assert exc.value.status_code == 400


def test_set_result_rejects_task_without_test_metadata(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)
    board = scenario_context["board"]
    column = (
        db.query(BoardColumn).filter(BoardColumn.board_id == board.id).order_by(BoardColumn.position).first()
    )
    plain_task = Task(
        title="Tarefa comum",
        workspace_id=scenario_context["workspace"].id,
        board_id=board.id,
        column_id=column.id,
        reporter_id=scenario_context["owner"].id,
    )
    db.add(plain_task)
    db.commit()
    db.refresh(plain_task)

    with pytest.raises(HTTPException) as exc:
        set_test_result(db, plain_task, "passed", scenario_context["owner"].id)
    assert exc.value.status_code == 404


# ── Agregação ────────────────────────────────────────────────────────────────


def test_aggregate_progress_counts_by_result_priority_and_app(scenario_context):
    db = scenario_context["db"]
    (scenario_context["dir"] / "manager").mkdir()
    (scenario_context["dir"] / "manager" / "dashboard-tests.md").write_text(
        SECOND_MD, encoding="utf-8"
    )
    run_import(scenario_context)

    task = db.query(Task).order_by(Task.id).first()
    set_test_result(db, task, "passed", scenario_context["owner"].id)

    progress = aggregate_test_progress(db, scenario_context["workspace"].id)

    assert progress["total_scenarios"] == 3
    assert progress["executed"] == 1
    assert progress["by_result"]["passed"] == 1
    assert progress["by_result"]["not_started"] == 2
    assert progress["pass_rate"] == 1.0
    assert progress["by_priority"]["P0"]["passed"] == 1
    assert progress["by_priority"]["P1"]["not_started"] == 1
    assert progress["by_app"]["gestao"]["passed"] == 1
    assert progress["by_app"]["manager"]["not_started"] == 1


def test_aggregate_progress_ignores_soft_deleted_tasks(scenario_context):
    from datetime import datetime

    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    task.deleted_at = datetime.now()
    db.commit()

    progress = aggregate_test_progress(db, scenario_context["workspace"].id)
    assert progress["total_scenarios"] == 1


def test_aggregate_progress_is_scoped_to_workspace(scenario_context):
    db = scenario_context["db"]
    run_import(scenario_context)

    other_owner = make_user(db, "other@tests.com", "Other", role="admin")
    other_workspace = make_workspace(db, other_owner, slug="ws-other")

    progress = aggregate_test_progress(db, other_workspace.id)
    assert progress["total_scenarios"] == 0
    assert progress["execution_rate"] == 0.0
    assert progress["pass_rate"] == 0.0


def test_list_modules_filters_and_counts(scenario_context):
    db = scenario_context["db"]
    (scenario_context["dir"] / "manager").mkdir()
    (scenario_context["dir"] / "manager" / "dashboard-tests.md").write_text(
        SECOND_MD, encoding="utf-8"
    )
    run_import(scenario_context)

    rows = list_test_modules(db, scenario_context["workspace"].id)
    assert [module.key for module, _ in rows] == ["G-01", "MG-04"]
    assert rows[0][1] == {"not_started": 2}

    filtered = list_test_modules(db, scenario_context["workspace"].id, app="manager")
    assert [module.key for module, _ in filtered] == ["MG-04"]

    by_coverage = list_test_modules(
        db, scenario_context["workspace"].id, e2e_coverage="dedicada"
    )
    assert [module.key for module, _ in by_coverage] == ["G-01"]


# ── Rotas ────────────────────────────────────────────────────────────────────


def make_member(db, workspace, email, role):
    user = make_user(db, email, name=email.split("@")[0])
    db.add(
        WorkspaceMember(
            workspace_id=workspace.id,
            user_id=user.id,
            role=role,
            status=MemberStatus.ACTIVE.value,
            invited_by=workspace.owner_id,
        )
    )
    db.commit()
    return user


def test_route_lists_modules_with_counts(scenario_context):
    from app.routers.test_scenarios import list_modules

    db = scenario_context["db"]
    run_import(scenario_context)

    modules = list_modules(
        workspace_id=scenario_context["workspace"].id,
        db=db,
        current_user=scenario_context["owner"],
    )
    assert [m.key for m in modules] == ["G-01"]
    assert modules[0].total_scenarios == 2
    assert modules[0].scenario_counts == {"not_started": 2}


def test_route_lists_module_scenarios_with_flattened_metadata(scenario_context):
    from app.routers.test_scenarios import list_module_tasks

    db = scenario_context["db"]
    run_import(scenario_context)

    rows = list_module_tasks(
        module_key="G-01",
        workspace_id=scenario_context["workspace"].id,
        db=db,
        current_user=scenario_context["owner"],
    )
    assert [row.test.scenario_key for row in rows] == ["G-01-01", "G-01-02"]
    assert rows[0].test.module_key == "G-01"
    assert rows[0].test.route == "/login"
    assert rows[0].test.result_label == "Não iniciado"
    assert rows[0].column_name == "A Fazer"


def test_route_module_scenarios_404_for_unknown_key(scenario_context):
    from app.routers.test_scenarios import list_module_tasks

    with pytest.raises(HTTPException) as exc:
        list_module_tasks(
            module_key="ZZ-99",
            workspace_id=scenario_context["workspace"].id,
            db=scenario_context["db"],
            current_user=scenario_context["owner"],
        )
    assert exc.value.status_code == 404


def test_route_progress_includes_last_import_run(scenario_context):
    from app.routers.test_scenarios import get_test_progress

    db = scenario_context["db"]
    run_import(scenario_context)

    progress = get_test_progress(
        workspace_id=scenario_context["workspace"].id,
        db=db,
        current_user=scenario_context["owner"],
    )
    assert progress.total_scenarios == 2
    assert progress.last_import is not None
    assert progress.last_import.tasks_created == 2
    assert progress.result_labels["passed"] == "Passou"


def test_route_test_result_updates_and_moves(scenario_context):
    from app.routers.tasks import update_test_result
    from app.schemas.testing import TestResult, TestResultUpdate

    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    original_column_id = task.column_id

    response = update_test_result(
        task_id=task.id,
        payload=TestResultUpdate(result=TestResult.passed),
        db=db,
        current_user=scenario_context["owner"],
    )
    done_column = (
        db.query(BoardColumn)
        .filter(
            BoardColumn.board_id == scenario_context["board"].id,
            BoardColumn.name == "Concluído",
        )
        .one()
    )
    assert response.test.result == "passed"
    assert response.test.result_label == "Passou"
    assert response.status == "done"
    assert response.column_id == done_column.id
    assert response.column_id != original_column_id


def test_route_test_result_denied_for_guest(scenario_context):
    from app.routers.tasks import update_test_result
    from app.schemas.testing import TestResult, TestResultUpdate

    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    guest = make_member(db, scenario_context["workspace"], "guest@tests.com", "guest")

    with pytest.raises(HTTPException) as exc:
        update_test_result(
            task_id=task.id,
            payload=TestResultUpdate(result=TestResult.passed),
            db=db,
            current_user=guest,
        )
    assert exc.value.status_code == 403


def test_route_modules_denied_for_non_member(scenario_context):
    from app.routers.test_scenarios import list_modules

    db = scenario_context["db"]
    run_import(scenario_context)
    outsider = make_user(db, "outsider@tests.com", "Outsider")

    with pytest.raises(HTTPException) as exc:
        list_modules(
            workspace_id=scenario_context["workspace"].id,
            db=db,
            current_user=outsider,
        )
    assert exc.value.status_code == 403


def test_route_import_denied_for_member(scenario_context):
    from app.routers.test_scenarios import run_import as run_import_route
    from app.schemas.testing import TestImportRequest

    db = scenario_context["db"]
    member = make_member(db, scenario_context["workspace"], "member@tests.com", "member")

    with pytest.raises(HTTPException) as exc:
        run_import_route(
            payload=TestImportRequest(
                board_id=scenario_context["board"].id,
                directory=str(scenario_context["dir"]),
            ),
            workspace_id=scenario_context["workspace"].id,
            db=db,
            current_user=member,
        )
    assert exc.value.status_code == 403


def test_route_import_runs_for_admin(scenarios_root):
    response = import_route(scenarios_root, "")
    assert response.summary["tasks_created"] == 2
    assert response.run is not None


def test_coverage_report_html_renders_module_rows(scenario_context):
    from app.services.test_report_service import render_coverage_html

    db = scenario_context["db"]
    run_import(scenario_context)
    task = db.query(Task).order_by(Task.id).first()
    set_test_result(db, task, "failed", scenario_context["owner"].id)

    html = render_coverage_html(
        progress=aggregate_test_progress(db, scenario_context["workspace"].id),
        modules=list_test_modules(db, scenario_context["workspace"].id),
    )
    assert "Status de testes" in html
    assert "G-01" in html
    assert "Falhou" in html


# ── Contenção de caminho na rota de import ───────────────────────────────────


@pytest.fixture()
def scenarios_root(scenario_context, monkeypatch):
    """Aponta TEST_SCENARIOS_ROOT para o diretório de specs do fixture."""
    from app.config import settings

    monkeypatch.setattr(settings, "TEST_SCENARIOS_ROOT", str(scenario_context["dir"]))
    return scenario_context


def import_route(context, directory):
    from app.routers.test_scenarios import run_import as run_import_route
    from app.schemas.testing import TestImportRequest

    return run_import_route(
        payload=TestImportRequest(
            board_id=context["board"].id, directory=directory
        ),
        workspace_id=context["workspace"].id,
        db=context["db"],
        current_user=context["owner"],
    )


def test_import_route_disabled_without_configured_root(scenario_context, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "TEST_SCENARIOS_ROOT", "")
    with pytest.raises(HTTPException) as exc:
        import_route(scenario_context, "")
    assert exc.value.status_code == 503


def test_import_route_accepts_subdirectory_of_root(scenarios_root):
    response = import_route(scenarios_root, "gestao")
    assert response.summary["tasks_created"] == 2
    # Só o rótulo relativo é persistido, não o layout do host.
    assert response.run.source_dir == "gestao"


def test_import_route_rejects_parent_traversal(scenarios_root):
    for attempt in ["..", "../..", "gestao/../../..", "./../"]:
        with pytest.raises(HTTPException) as exc:
            import_route(scenarios_root, attempt)
        assert exc.value.status_code == 400
        assert "fora da raiz" in exc.value.detail


def test_import_route_rejects_absolute_path(scenarios_root, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()
    for attempt in [str(outside), "/etc", "~/", "//etc"]:
        with pytest.raises(HTTPException) as exc:
            import_route(scenarios_root, attempt)
        assert exc.value.status_code == 400


def test_import_route_rejects_symlink_escaping_root(scenarios_root, tmp_path):
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "segredo.md").write_text(SAMPLE_MD, encoding="utf-8")
    (scenarios_root["dir"] / "atalho").symlink_to(outside, target_is_directory=True)

    with pytest.raises(HTTPException) as exc:
        import_route(scenarios_root, "atalho")
    assert exc.value.status_code == 400
    assert "fora da raiz" in exc.value.detail


def test_import_route_rejects_missing_subdirectory(scenarios_root):
    with pytest.raises(HTTPException) as exc:
        import_route(scenarios_root, "nao-existe")
    assert exc.value.status_code == 400
    assert "não encontrado" in exc.value.detail


def test_import_errors_do_not_leak_host_paths(scenarios_root):
    (scenarios_root["dir"] / "quebrado.md").write_text("sem titulo\n", encoding="utf-8")
    response = import_route(scenarios_root, "")

    assert len(response.summary["errors"]) == 1
    assert response.summary["errors"][0].startswith("quebrado.md:")
    assert str(scenarios_root["dir"]) not in response.summary["errors"][0]
