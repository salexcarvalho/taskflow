"""Importa cenários de teste em Markdown para tasks do TaskFlow.

Uso:

    cd backend && source venv/bin/activate
    PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db \\
      python scripts/import_test_scenarios.py \\
        --dir /caminho/para/ScoutManager/specs/tests \\
        --workspace acme-workspace \\
        --board "Testes — ScoutManager" \\
        --project "ScoutManager"

A importação é idempotente: casa por `scenario_key` e nunca sobrescreve o
resultado do teste nem a coluna do Kanban de uma task já existente.
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy.orm import Session  # noqa: E402

from app.database import SessionLocal, init_db  # noqa: E402
from app.models.board import Board, BoardColumn  # noqa: E402
from app.models.plan import Plan  # noqa: E402
from app.models.user import User  # noqa: E402
from app.models.workspace import (  # noqa: E402
    MemberRole,
    MemberStatus,
    Workspace,
    WorkspaceMember,
)
from app.services.test_scenario_service import import_directory  # noqa: E402

DEFAULT_COLUMNS = [
    ("A Fazer", "open", "#6B7280"),
    ("Testando", "in_progress", "#F59E0B"),
    ("Concluído", "done", "#10B981"),
]


def _resolve_workspace(db: Session, reference: str | None) -> Workspace:
    query = db.query(Workspace).filter(Workspace.is_active == 1)
    if reference:
        workspace = query.filter(
            (Workspace.slug == reference) | (Workspace.name == reference)
        ).first()
        if workspace is None and reference.isdigit():
            workspace = query.filter(Workspace.id == int(reference)).first()
        if workspace is None:
            raise SystemExit(f"Workspace não encontrado: {reference}")
        return workspace

    workspace = query.order_by(Workspace.id).first()
    if workspace is None:
        raise SystemExit("Nenhum workspace ativo. Rode um dos scripts de seed antes.")
    return workspace


def _resolve_reporter(db: Session, workspace: Workspace, email: str | None) -> User:
    if email:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            raise SystemExit(f"Usuário não encontrado: {email}")
        return user

    member = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
            WorkspaceMember.role.in_([MemberRole.OWNER.value, "admin"]),
        )
        .order_by(WorkspaceMember.id)
        .first()
    )
    if member is None:
        raise SystemExit(
            f"Workspace '{workspace.slug}' sem owner/admin ativo para assinar as tasks."
        )
    return db.query(User).filter(User.id == member.user_id).one()


def _resolve_board(db: Session, workspace: Workspace, name: str, owner: User) -> Board:
    board = (
        db.query(Board)
        .filter(Board.workspace_id == workspace.id, Board.name == name)
        .first()
    )
    if board is None:
        board = Board(
            name=name,
            description="Cenários de teste importados de specs/tests",
            workspace_id=workspace.id,
            owner_id=owner.id,
        )
        db.add(board)
        db.flush()
        print(f"  board criado: {name}")

    has_columns = (
        db.query(BoardColumn).filter(BoardColumn.board_id == board.id).count() > 0
    )
    if not has_columns:
        for position, (column_name, column_status, color) in enumerate(DEFAULT_COLUMNS):
            db.add(
                BoardColumn(
                    board_id=board.id,
                    name=column_name,
                    position=position,
                    status=column_status,
                    color=color,
                )
            )
        db.flush()
        print(f"  colunas padrão criadas: {', '.join(c[0] for c in DEFAULT_COLUMNS)}")

    db.commit()
    db.refresh(board)
    return board


def _resolve_project(
    db: Session, workspace: Workspace, name: str | None, owner: User
) -> int | None:
    if not name:
        return None
    project = (
        db.query(Plan)
        .filter(Plan.workspace_id == workspace.id, Plan.title == name)
        .first()
    )
    if project is None:
        project = Plan(
            title=name,
            description="Projeto de cenários de teste importados",
            workspace_id=workspace.id,
            owner_id=owner.id,
            status="active",
        )
        db.add(project)
        db.commit()
        db.refresh(project)
        print(f"  projeto criado: {name}")
    return project.id


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dir", required=True, help="Diretório com os .md de cenários")
    parser.add_argument("--workspace", help="Slug, nome ou id do workspace de destino")
    parser.add_argument(
        "--board",
        default="Testes — ScoutManager",
        help="Nome do board de destino (criado se não existir)",
    )
    parser.add_argument("--project", help="Nome do projeto/plano a vincular às tasks")
    parser.add_argument("--reporter", help="E-mail do usuário que assina as tasks")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Faz o parse e reporta o que mudaria, sem gravar",
    )
    args = parser.parse_args()

    directory = Path(args.dir).expanduser().resolve()
    if not directory.is_dir():
        raise SystemExit(f"Diretório não encontrado: {directory}")

    init_db()
    db = SessionLocal()
    try:
        workspace = _resolve_workspace(db, args.workspace)
        reporter = _resolve_reporter(db, workspace, args.reporter)
        print(f"workspace: {workspace.name} ({workspace.slug})")
        print(f"reporter:  {reporter.email}")

        board = _resolve_board(db, workspace, args.board, reporter)
        project_id = _resolve_project(db, workspace, args.project, reporter)

        summary, run = import_directory(
            db,
            workspace_id=workspace.id,
            board_id=board.id,
            reporter_id=reporter.id,
            directory=directory,
            project_id=project_id,
            dry_run=args.dry_run,
        )
    finally:
        db.close()

    print()
    print(f"arquivos processados: {len(summary.processed_files)}")
    print(f"módulos:              {summary.modules_touched}")
    print(f"tasks criadas:        {summary.tasks_created}")
    print(f"tasks atualizadas:    {summary.tasks_updated}")
    print(f"tasks sem mudança:    {summary.tasks_skipped}")
    if summary.errors:
        print(f"\narquivos ignorados ({len(summary.errors)}):")
        for error in summary.errors:
            print(f"  - {error}")
    if args.dry_run:
        print("\n[dry-run] nada foi gravado.")
    elif run:
        print(f"\nimport run #{run.id} registrado.")
    return 1 if summary.errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
