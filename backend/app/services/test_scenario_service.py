"""Importação e acompanhamento de cenários de teste escritos em Markdown.

O formato aceito é o do template `docs/testing/_template-cenario.md`:

    # Cenários de Teste — <nome do módulo>

    > App: gestao
    > Rota(s): /login
    > Spec relacionada: —
    > E2e Playwright existente: gestao/e2e/01-login.spec.ts
    > Perfis relevantes: todos

    ## Resumo
    | ID | Título | Categoria | Prioridade | Status |
    |---|---|---|---|---|
    | G-01-01 | Login com credenciais válidas | Caminho feliz | P0 | Não iniciado |

    ## G-01-01 — Login com credenciais válidas
    ```gherkin
    Dado que estou na tela de login
    ...
    ```

Um cenário vira uma Task. O que é específico de teste mora em
`TaskTestMetadata`, para manter a tabela `tasks` genérica.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Iterable, Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.models.board import Board, BoardColumn
from app.models.task import Task
from app.models.testing import TaskTestMetadata, TestImportRun, TestModule
from app.services.task_service import _add_task_history, resolve_board_column_status


# ── Vocabulário ──────────────────────────────────────────────────────────────

TEST_RESULTS = ("not_started", "in_progress", "passed", "failed", "blocked")
TEST_RESULT_LABELS = {
    "not_started": "Não iniciado",
    "in_progress": "Em andamento",
    "passed": "Passou",
    "failed": "Falhou",
    "blocked": "Bloqueado",
}
# Resultados que fecham o cenário e disparam a automação de coluna.
TERMINAL_RESULTS = {"passed", "failed", "blocked"}

VALID_PRIORITIES = ("P0", "P1", "P2")
VALID_COVERAGE = ("dedicada", "parcial", "nenhuma")

# Prioridade do módulo (P0/P1/P2) → prioridade nativa da Task.
PRIORITY_TO_TASK_PRIORITY = {"P0": "critical", "P1": "high", "P2": "medium"}

EMPTY_MARKERS = {"", "-", "—", "–", "n/a", "na", "nenhuma", "nenhum", "tbd"}

MODULE_KEY_PATTERN = re.compile(r"^[A-Z]{1,4}-\d{1,3}$")
SCENARIO_KEY_PATTERN = re.compile(r"^([A-Z]{1,4}-\d{1,3})-(\d{1,3})$")


def _normalize_token(value: Optional[str]) -> str:
    normalized = unicodedata.normalize("NFKD", str(value or ""))
    return normalized.encode("ascii", "ignore").decode("ascii").strip().lower()


def _clean(value: Optional[str]) -> Optional[str]:
    text = (value or "").strip()
    if _normalize_token(text) in EMPTY_MARKERS:
        return None
    return text


def normalize_result(value: Optional[str]) -> Optional[str]:
    """Aceita tanto a chave interna quanto o rótulo em português do .md."""
    if value is None:
        return None
    raw = str(getattr(value, "value", value)).strip()
    if raw in TEST_RESULTS:
        return raw
    token = _normalize_token(raw)
    for key, label in TEST_RESULT_LABELS.items():
        if token in {_normalize_token(key), _normalize_token(label)}:
            return key
    aliases = {
        "nao iniciado": "not_started",
        "pendente": "not_started",
        "em andamento": "in_progress",
        "executando": "in_progress",
        "testando": "in_progress",
        "passou": "passed",
        "ok": "passed",
        "aprovado": "passed",
        "falhou": "failed",
        "falha": "failed",
        "reprovado": "failed",
        "bloqueado": "blocked",
        "impedido": "blocked",
    }
    return aliases.get(token)


# ── Parser ───────────────────────────────────────────────────────────────────


@dataclass
class ParsedScenario:
    scenario_key: str
    title: str
    category: Optional[str] = None
    gherkin: Optional[str] = None
    test_data: Optional[str] = None
    summary_result: Optional[str] = None


@dataclass
class ParsedModule:
    key: str
    name: str
    app: Optional[str] = None
    section: Optional[str] = None
    route: Optional[str] = None
    profiles: Optional[str] = None
    priority: Optional[str] = None
    e2e_coverage: Optional[str] = None
    spec_ref: Optional[str] = None
    source_file: Optional[str] = None
    scenarios: list[ParsedScenario] = field(default_factory=list)


HEADER_FIELDS = {
    "app": "app",
    "aplicacao": "app",
    "secao": "section",
    "modulo": "section",
    "rota": "route",
    "rotas": "route",
    "rota(s)": "route",
    "spec relacionada": "spec_ref",
    "spec": "spec_ref",
    "e2e playwright existente": "e2e_raw",
    "e2e playwright": "e2e_raw",
    "e2e": "e2e_raw",
    "perfis relevantes": "profiles",
    "perfis": "profiles",
    "prioridade": "priority",
    "cobertura e2e": "e2e_coverage",
}


def _infer_coverage(raw_e2e: Optional[str]) -> Optional[str]:
    """Deriva `dedicada|parcial|nenhuma` da linha "E2e Playwright existente"."""
    if raw_e2e is None:
        return "nenhuma"
    token = _normalize_token(raw_e2e)
    for known in VALID_COVERAGE:
        if known in token:
            return known
    if "parcial" in token or "indireto" in token:
        return "parcial"
    if ".spec." in token or ".test." in token or "/e2e/" in token:
        return "dedicada"
    return "nenhuma"


def _normalize_priority(value: Optional[str]) -> Optional[str]:
    cleaned = _clean(value)
    if not cleaned:
        return None
    upper = cleaned.upper()
    match = re.search(r"P[0-2]", upper)
    return match.group(0) if match else None


def _split_table_row(line: str) -> list[str]:
    stripped = line.strip().strip("|")
    return [cell.strip() for cell in stripped.split("|")]


def _is_separator_row(cells: Iterable[str]) -> bool:
    return all(re.fullmatch(r":?-{2,}:?", cell or "") for cell in cells)


def parse_scenario_markdown(content: str, source_file: Optional[str] = None) -> ParsedModule:
    """Converte o conteúdo de um .md de cenários num `ParsedModule`.

    Levanta ValueError quando o arquivo não segue o template (sem título,
    sem chave de módulo derivável ou sem nenhum cenário).
    """
    lines = content.splitlines()

    title_line = next((line for line in lines if line.startswith("# ")), None)
    if not title_line:
        raise ValueError("Arquivo sem título de nível 1 (`# Cenários de Teste — ...`)")

    module_name = re.sub(
        r"^\s*cen[áa]rios?\s+de\s+teste\s*[—–-]\s*",
        "",
        title_line[2:].strip(),
        flags=re.IGNORECASE,
    ).strip()
    module_name = module_name or title_line[2:].strip()

    header: dict[str, str] = {}
    for line in lines:
        if not line.startswith(">"):
            continue
        body = line.lstrip(">").strip()
        if ":" not in body:
            continue
        raw_label, raw_value = body.split(":", 1)
        field_name = HEADER_FIELDS.get(_normalize_token(raw_label))
        if field_name and field_name not in header:
            header[field_name] = raw_value.strip()

    summary: dict[str, dict[str, Optional[str]]] = {}
    in_table = False
    for line in lines:
        stripped = line.strip()
        if not stripped.startswith("|"):
            in_table = False
            continue
        cells = _split_table_row(stripped)
        if _is_separator_row(cells):
            continue
        if _normalize_token(cells[0]) in {"id", "cenario", "chave"}:
            in_table = True
            continue
        if not in_table:
            continue
        scenario_key = cells[0].strip().upper()
        if not SCENARIO_KEY_PATTERN.match(scenario_key):
            continue
        summary[scenario_key] = {
            "title": cells[1].strip() if len(cells) > 1 else "",
            "category": _clean(cells[2]) if len(cells) > 2 else None,
            "priority": _normalize_priority(cells[3]) if len(cells) > 3 else None,
            "result": normalize_result(cells[4]) if len(cells) > 4 else None,
        }

    scenarios: list[ParsedScenario] = []
    current: Optional[ParsedScenario] = None
    current_body: list[str] = []

    def _flush() -> None:
        if current is None:
            return
        current.gherkin = _extract_fenced_block(current_body, "gherkin")
        current.test_data = _extract_labeled_block(current_body, ("dados de teste", "dados"))
        scenarios.append(current)

    for line in lines:
        heading = re.match(r"^##\s+(.*)$", line)
        if heading:
            _flush()
            current = None
            current_body = []
            heading_text = heading.group(1).strip()
            parts = re.split(r"\s+[—–-]\s+", heading_text, maxsplit=1)
            scenario_key = parts[0].strip().upper()
            if not SCENARIO_KEY_PATTERN.match(scenario_key):
                continue
            summary_row = summary.get(scenario_key, {})
            title = parts[1].strip() if len(parts) > 1 else ""
            current = ParsedScenario(
                scenario_key=scenario_key,
                title=title or summary_row.get("title") or scenario_key,
                category=summary_row.get("category"),
                summary_result=summary_row.get("result"),
            )
            continue
        if current is not None:
            current_body.append(line)

    _flush()

    if not scenarios:
        raise ValueError("Nenhum cenário `## <ID> — <título>` encontrado")

    module_key = _clean(header.get("modulo_key")) or _derive_module_key(scenarios)

    priority = _normalize_priority(header.get("priority"))
    if not priority:
        priority = next(
            (
                summary[s.scenario_key]["priority"]
                for s in scenarios
                if summary.get(s.scenario_key, {}).get("priority")
            ),
            None,
        )

    e2e_coverage = _clean(header.get("e2e_coverage"))
    if e2e_coverage not in VALID_COVERAGE:
        e2e_coverage = _infer_coverage(header.get("e2e_raw"))

    return ParsedModule(
        key=module_key,
        name=module_name,
        app=_clean(header.get("app")),
        section=_clean(header.get("section")),
        route=_clean(header.get("route")),
        profiles=_clean(header.get("profiles")),
        priority=priority,
        e2e_coverage=e2e_coverage,
        spec_ref=_clean(header.get("spec_ref")),
        source_file=source_file,
        scenarios=scenarios,
    )


def _derive_module_key(scenarios: list[ParsedScenario]) -> str:
    keys = {
        SCENARIO_KEY_PATTERN.match(s.scenario_key).group(1)
        for s in scenarios
        if SCENARIO_KEY_PATTERN.match(s.scenario_key)
    }
    if len(keys) != 1:
        raise ValueError(
            "Não foi possível derivar a chave do módulo: os cenários apontam para "
            f"{sorted(keys) or 'nenhum módulo'}"
        )
    return keys.pop()


def _extract_fenced_block(body_lines: list[str], language: str) -> Optional[str]:
    collected: list[str] = []
    inside = False
    for line in body_lines:
        fence = re.match(r"^\s*```(\w*)", line)
        if fence:
            if inside:
                break
            if fence.group(1).lower() == language.lower():
                inside = True
            continue
        if inside:
            collected.append(line)
    text = "\n".join(collected).strip("\n")
    return text or None


def _extract_labeled_block(body_lines: list[str], labels: tuple[str, ...]) -> Optional[str]:
    normalized_labels = {_normalize_token(label) for label in labels}
    collected: list[str] = []
    capturing = False
    for line in body_lines:
        heading = re.match(r"^\s*(?:\*\*|###+\s*)(.+?)(?:\*\*)?\s*:?\s*$", line)
        if heading and _normalize_token(heading.group(1).rstrip(":")) in normalized_labels:
            capturing = True
            continue
        if capturing:
            if re.match(r"^\s*(?:\*\*|###+)", line) or line.strip().startswith("```"):
                break
            collected.append(line)
    text = "\n".join(collected).strip()
    return text or None


# ── Importação ───────────────────────────────────────────────────────────────


@dataclass
class ImportSummary:
    modules_touched: int = 0
    tasks_created: int = 0
    tasks_updated: int = 0
    tasks_skipped: int = 0
    processed_files: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def resolve_scenarios_directory(subpath: Optional[str]) -> Path:
    """Resolve um subcaminho enviado pelo cliente dentro de TEST_SCENARIOS_ROOT.

    A rota HTTP nunca aceita caminho absoluto: `subpath` é sempre relativo à
    raiz configurada, e a resolução é validada por realpath para barrar
    traversal (`../`) e symlink apontando para fora da raiz. Sem a raiz
    configurada a importação por API fica desligada — o script CLI, que roda
    com as credenciais do operador na própria máquina, não passa por aqui.
    """
    configured_root = (settings.TEST_SCENARIOS_ROOT or "").strip()
    if not configured_root:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Import de cenários por API desabilitado: configure "
                "TEST_SCENARIOS_ROOT no backend ou use scripts/import_test_scenarios.py."
            ),
        )

    root = Path(configured_root).expanduser().resolve()
    if not root.is_dir():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="TEST_SCENARIOS_ROOT aponta para um diretório inexistente no backend.",
        )

    candidate_path = (subpath or "").strip().lstrip("/")
    if candidate_path and (
        Path(candidate_path).is_absolute() or candidate_path.startswith("~")
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Informe um subdiretório relativo à raiz de cenários, não um caminho absoluto.",
        )

    candidate = (root / candidate_path).resolve()
    if candidate != root and root not in candidate.parents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Subdiretório fora da raiz de cenários permitida.",
        )
    if not candidate.is_dir():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Subdiretório de cenários não encontrado.",
        )
    return candidate


def collect_markdown_files(directory: Path) -> list[Path]:
    """Todos os .md do diretório, exceto os que começam com `_` (templates)."""
    return sorted(
        path
        for path in directory.rglob("*.md")
        if path.is_file() and not path.name.startswith("_")
    )


def _upsert_module(
    db: Session, workspace_id: int, parsed: ParsedModule
) -> TestModule:
    module = (
        db.query(TestModule)
        .filter(
            TestModule.workspace_id == workspace_id,
            TestModule.key == parsed.key,
        )
        .first()
    )
    if module is None:
        module = TestModule(workspace_id=workspace_id, key=parsed.key, name=parsed.name)
        db.add(module)

    module.name = parsed.name
    module.app = parsed.app
    module.section = parsed.section
    module.route = parsed.route
    module.profiles = parsed.profiles
    module.priority = parsed.priority
    module.e2e_coverage = parsed.e2e_coverage
    module.spec_ref = parsed.spec_ref
    module.source_file = parsed.source_file
    db.flush()
    return module


def _first_column(db: Session, board_id: int) -> Optional[BoardColumn]:
    return (
        db.query(BoardColumn)
        .filter(BoardColumn.board_id == board_id)
        .order_by(BoardColumn.position)
        .first()
    )


def import_parsed_module(
    db: Session,
    *,
    workspace_id: int,
    board_id: int,
    reporter_id: int,
    parsed: ParsedModule,
    project_id: Optional[int] = None,
    summary: Optional[ImportSummary] = None,
) -> ImportSummary:
    """Cria/atualiza as tasks de um módulo parseado.

    Reimportação casa por `scenario_key` e nunca sobrescreve `result` nem a
    coluna do Kanban — isso é progresso do time, não dado do arquivo.
    """
    summary = summary or ImportSummary()
    module = _upsert_module(db, workspace_id, parsed)
    summary.modules_touched += 1

    default_column = _first_column(db, board_id)
    if default_column is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O board de destino não possui colunas",
        )
    task_priority = PRIORITY_TO_TASK_PRIORITY.get(parsed.priority or "", "medium")

    for scenario in parsed.scenarios:
        title = f"[{module.key}] {scenario.title}".strip()
        metadata = (
            db.query(TaskTestMetadata)
            .filter(
                TaskTestMetadata.workspace_id == workspace_id,
                TaskTestMetadata.scenario_key == scenario.scenario_key,
            )
            .first()
        )

        if metadata is None:
            position = (
                db.query(func.count(Task.id))
                .filter(
                    Task.board_id == board_id,
                    Task.column_id == default_column.id,
                )
                .scalar()
                or 0
            )
            task = Task(
                title=title,
                description=_build_description(module, scenario),
                workspace_id=workspace_id,
                board_id=board_id,
                column_id=default_column.id,
                reporter_id=reporter_id,
                priority=task_priority,
                status=resolve_board_column_status(default_column) or "open",
                position=position,
                tags=["teste", module.key],
                project_id=project_id,
            )
            db.add(task)
            db.flush()

            db.add(
                TaskTestMetadata(
                    task_id=task.id,
                    workspace_id=workspace_id,
                    test_module_id=module.id,
                    scenario_key=scenario.scenario_key,
                    category=scenario.category,
                    result=scenario.summary_result or "not_started",
                    gherkin=scenario.gherkin,
                    test_data=scenario.test_data,
                )
            )
            db.flush()
            summary.tasks_created += 1
            continue

        task = (
            db.query(Task)
            .filter(Task.id == metadata.task_id, Task.deleted_at.is_(None))
            .first()
        )
        if task is None:
            summary.tasks_skipped += 1
            continue

        changed = False
        if task.title != title:
            task.title = title
            changed = True
        new_description = _build_description(module, scenario)
        if task.description != new_description:
            task.description = new_description
            changed = True
        if task.priority != task_priority:
            task.priority = task_priority
            changed = True
        if metadata.test_module_id != module.id:
            metadata.test_module_id = module.id
            changed = True
        if metadata.category != scenario.category:
            metadata.category = scenario.category
            changed = True
        if metadata.gherkin != scenario.gherkin:
            metadata.gherkin = scenario.gherkin
            changed = True
        if metadata.test_data != scenario.test_data:
            metadata.test_data = scenario.test_data
            changed = True

        if changed:
            task.updated_at = datetime.now()
            summary.tasks_updated += 1
        else:
            summary.tasks_skipped += 1

    return summary


def _build_description(module: TestModule, scenario: ParsedScenario) -> str:
    parts = [f"Cenário {scenario.scenario_key} — módulo {module.key} ({module.name})."]
    if module.route:
        parts.append(f"Rota: {module.route}")
    if module.profiles:
        parts.append(f"Perfis: {module.profiles}")
    if scenario.category:
        parts.append(f"Categoria: {scenario.category}")
    if module.source_file:
        parts.append(f"Origem: {module.source_file}")
    return "\n".join(parts)


def import_directory(
    db: Session,
    *,
    workspace_id: int,
    board_id: int,
    reporter_id: int,
    directory: Path,
    project_id: Optional[int] = None,
    dry_run: bool = False,
    source_label: Optional[str] = None,
) -> tuple[ImportSummary, Optional[TestImportRun]]:
    if not directory.is_dir():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Diretório de cenários não encontrado",
        )

    board = (
        db.query(Board)
        .filter(Board.id == board_id, Board.workspace_id == workspace_id)
        .first()
    )
    if board is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Board não encontrado neste workspace",
        )

    summary = ImportSummary()
    for path in collect_markdown_files(directory):
        relative = str(path.relative_to(directory))
        try:
            parsed = parse_scenario_markdown(
                path.read_text(encoding="utf-8"), source_file=relative
            )
        except ValueError as exc:
            summary.errors.append(f"{relative}: {exc}")
            continue

        import_parsed_module(
            db,
            workspace_id=workspace_id,
            board_id=board_id,
            reporter_id=reporter_id,
            parsed=parsed,
            project_id=project_id,
            summary=summary,
        )
        summary.processed_files.append(relative)

    if dry_run:
        db.rollback()
        return summary, None

    run = TestImportRun(
        workspace_id=workspace_id,
        executed_by=reporter_id,
        # Rótulo curto: o registro é lido por qualquer membro do workspace,
        # então não guardamos o layout de diretórios do host.
        source_dir=source_label or directory.name,
        processed_files=summary.processed_files,
        modules_touched=summary.modules_touched,
        tasks_created=summary.tasks_created,
        tasks_updated=summary.tasks_updated,
        tasks_skipped=summary.tasks_skipped,
        errors=summary.errors,
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return summary, run


# ── Resultado do teste ───────────────────────────────────────────────────────


def _done_column(db: Session, board_id: int) -> Optional[BoardColumn]:
    columns = (
        db.query(BoardColumn)
        .filter(BoardColumn.board_id == board_id)
        .order_by(BoardColumn.position)
        .all()
    )
    for column in columns:
        if resolve_board_column_status(column) == "done":
            return column
    return None


def set_test_result(
    db: Session,
    task: Task,
    result: str,
    user_id: int,
    *,
    auto_move: bool = True,
) -> TaskTestMetadata:
    """Atualiza só o resultado do cenário, gravando em TaskHistory.

    Resultado terminal (passou/falhou/bloqueado) move a task para a coluna
    "Concluído" do board, quando existir — o movimento continua editável
    manualmente depois.
    """
    normalized = normalize_result(result)
    if normalized is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Resultado inválido. Use um de: {', '.join(TEST_RESULTS)}",
        )

    metadata = (
        db.query(TaskTestMetadata)
        .filter(TaskTestMetadata.task_id == task.id)
        .first()
    )
    if metadata is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Esta tarefa não é um cenário de teste",
        )

    previous = metadata.result
    if previous != normalized:
        metadata.result = normalized
        metadata.result_updated_at = datetime.now()
        metadata.result_updated_by = user_id
        _add_task_history(db, task.id, user_id, "test_result", previous, normalized)

    if auto_move and normalized in TERMINAL_RESULTS:
        done_column = _done_column(db, task.board_id)
        if done_column and task.column_id != done_column.id:
            old_column_id = task.column_id
            task.column_id = done_column.id
            task.position = (
                db.query(func.count(Task.id))
                .filter(
                    Task.board_id == task.board_id,
                    Task.column_id == done_column.id,
                    Task.id != task.id,
                )
                .scalar()
                or 0
            )
            _add_task_history(
                db,
                task.id,
                user_id,
                "column_id",
                str(old_column_id),
                str(done_column.id),
            )
            resolved_status = resolve_board_column_status(done_column)
            if resolved_status and task.status != resolved_status:
                previous_status = task.status
                task.status = resolved_status
                _add_task_history(
                    db, task.id, user_id, "status", previous_status, resolved_status
                )

    task.updated_at = datetime.now()
    db.commit()
    db.refresh(metadata)
    return metadata


# ── Agregação ────────────────────────────────────────────────────────────────


def list_test_modules(
    db: Session,
    workspace_id: int,
    *,
    app: Optional[str] = None,
    priority: Optional[str] = None,
    e2e_coverage: Optional[str] = None,
    search: Optional[str] = None,
) -> list[tuple[TestModule, dict[str, int]]]:
    query = db.query(TestModule).filter(TestModule.workspace_id == workspace_id)
    if app:
        query = query.filter(TestModule.app == app)
    if priority:
        query = query.filter(TestModule.priority == priority)
    if e2e_coverage:
        query = query.filter(TestModule.e2e_coverage == e2e_coverage)
    if search:
        query = query.filter(TestModule.name.contains(search))

    modules = query.order_by(TestModule.key).all()
    if not modules:
        return []

    counts_rows = (
        db.query(
            TaskTestMetadata.test_module_id,
            TaskTestMetadata.result,
            func.count(TaskTestMetadata.task_id),
        )
        .join(Task, Task.id == TaskTestMetadata.task_id)
        .filter(
            TaskTestMetadata.test_module_id.in_([m.id for m in modules]),
            Task.deleted_at.is_(None),
        )
        .group_by(TaskTestMetadata.test_module_id, TaskTestMetadata.result)
        .all()
    )
    counts: dict[int, dict[str, int]] = {}
    for module_id, result, total in counts_rows:
        counts.setdefault(module_id, {})[result or "not_started"] = int(total)

    return [(module, counts.get(module.id, {})) for module in modules]


def _empty_result_counts() -> dict[str, int]:
    return {result: 0 for result in TEST_RESULTS}


def aggregate_test_progress(
    db: Session,
    workspace_id: int,
    *,
    app: Optional[str] = None,
    priority: Optional[str] = None,
) -> dict:
    """Contagens por resultado, prioridade e app — a aba Resumo, via API."""
    query = (
        db.query(
            TaskTestMetadata.result,
            TestModule.priority,
            TestModule.app,
            func.count(TaskTestMetadata.task_id),
        )
        .join(TestModule, TestModule.id == TaskTestMetadata.test_module_id)
        .join(Task, Task.id == TaskTestMetadata.task_id)
        .filter(
            TaskTestMetadata.workspace_id == workspace_id,
            Task.deleted_at.is_(None),
        )
        .group_by(TaskTestMetadata.result, TestModule.priority, TestModule.app)
    )
    if app:
        query = query.filter(TestModule.app == app)
    if priority:
        query = query.filter(TestModule.priority == priority)

    by_result = _empty_result_counts()
    by_priority: dict[str, dict[str, int]] = {}
    by_app: dict[str, dict[str, int]] = {}
    total = 0

    for result, module_priority, module_app, count in query.all():
        result_key = result or "not_started"
        count = int(count)
        total += count
        by_result[result_key] = by_result.get(result_key, 0) + count

        priority_key = module_priority or "sem prioridade"
        by_priority.setdefault(priority_key, _empty_result_counts())
        by_priority[priority_key][result_key] = (
            by_priority[priority_key].get(result_key, 0) + count
        )

        app_key = module_app or "sem app"
        by_app.setdefault(app_key, _empty_result_counts())
        by_app[app_key][result_key] = by_app[app_key].get(result_key, 0) + count

    executed = total - by_result.get("not_started", 0)
    passed = by_result.get("passed", 0)

    return {
        "total_scenarios": total,
        "executed": executed,
        "execution_rate": round(executed / total, 4) if total else 0.0,
        "pass_rate": round(passed / executed, 4) if executed else 0.0,
        "by_result": by_result,
        "by_priority": by_priority,
        "by_app": by_app,
    }


def get_last_import_run(db: Session, workspace_id: int) -> Optional[TestImportRun]:
    return (
        db.query(TestImportRun)
        .filter(TestImportRun.workspace_id == workspace_id)
        .order_by(TestImportRun.executed_at.desc(), TestImportRun.id.desc())
        .first()
    )
