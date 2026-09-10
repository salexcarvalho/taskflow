from datetime import datetime
from enum import Enum
from typing import Any, List, Optional

from pydantic import BaseModel, Field


class TestResult(str, Enum):
    not_started = "not_started"
    in_progress = "in_progress"
    passed = "passed"
    failed = "failed"
    blocked = "blocked"


class TestPriority(str, Enum):
    p0 = "P0"
    p1 = "P1"
    p2 = "P2"


class TestCoverage(str, Enum):
    dedicada = "dedicada"
    parcial = "parcial"
    nenhuma = "nenhuma"


class TestModuleResponse(BaseModel):
    id: int
    workspace_id: int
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
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    scenario_counts: dict[str, int] = Field(default_factory=dict)
    total_scenarios: int = 0

    class Config:
        from_attributes = True


class TestMetadataResponse(BaseModel):
    task_id: int
    test_module_id: int
    module_key: Optional[str] = None
    module_name: Optional[str] = None
    app: Optional[str] = None
    route: Optional[str] = None
    profiles: Optional[str] = None
    priority: Optional[str] = None
    e2e_coverage: Optional[str] = None
    spec_ref: Optional[str] = None
    scenario_key: str
    category: Optional[str] = None
    result: str
    result_label: Optional[str] = None
    result_updated_at: Optional[datetime] = None
    result_updated_by: Optional[int] = None
    gherkin: Optional[str] = None
    test_data: Optional[str] = None

    class Config:
        from_attributes = True


class TestScenarioTaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    board_id: int
    column_id: int
    column_name: Optional[str] = None
    status: str
    priority: str
    assignee_id: Optional[int] = None
    assignee_name: Optional[str] = None
    updated_at: Optional[datetime] = None
    test: TestMetadataResponse


class TestResultUpdate(BaseModel):
    result: TestResult
    auto_move: bool = Field(
        default=True,
        description="Move a tarefa para a coluna 'Concluído' em resultado terminal",
    )


class TestResultUpdateResponse(BaseModel):
    task_id: int
    column_id: int
    status: str
    test: TestMetadataResponse


class TestImportRunResponse(BaseModel):
    id: int
    workspace_id: int
    executed_at: Optional[datetime] = None
    executed_by: Optional[int] = None
    source_dir: Optional[str] = None
    processed_files: List[str] = Field(default_factory=list)
    modules_touched: int = 0
    tasks_created: int = 0
    tasks_updated: int = 0
    tasks_skipped: int = 0
    errors: List[str] = Field(default_factory=list)

    class Config:
        from_attributes = True


class TestImportRequest(BaseModel):
    board_id: int
    directory: str = Field(
        default="",
        description=(
            "Subdiretório relativo a TEST_SCENARIOS_ROOT. Vazio importa a raiz. "
            "Caminhos absolutos são rejeitados."
        ),
    )
    project_id: Optional[int] = None
    dry_run: bool = False


class TestProgressResponse(BaseModel):
    total_scenarios: int
    executed: int
    execution_rate: float
    pass_rate: float
    by_result: dict[str, int]
    by_priority: dict[str, dict[str, int]]
    by_app: dict[str, dict[str, int]]
    result_labels: dict[str, str]
    last_import: Optional[TestImportRunResponse] = None


class TestImportUploadResponse(BaseModel):
    summary: dict[str, Any]
    run: Optional[TestImportRunResponse] = None


def build_metadata_response(metadata, module) -> TestMetadataResponse:
    """Achata TaskTestMetadata + TestModule no payload consumido pela UI."""
    from app.services.test_scenario_service import TEST_RESULT_LABELS

    return TestMetadataResponse(
        task_id=metadata.task_id,
        test_module_id=metadata.test_module_id,
        module_key=module.key if module else None,
        module_name=module.name if module else None,
        app=module.app if module else None,
        route=module.route if module else None,
        profiles=module.profiles if module else None,
        priority=module.priority if module else None,
        e2e_coverage=module.e2e_coverage if module else None,
        spec_ref=module.spec_ref if module else None,
        scenario_key=metadata.scenario_key,
        category=metadata.category,
        result=metadata.result,
        result_label=TEST_RESULT_LABELS.get(metadata.result, metadata.result),
        result_updated_at=metadata.result_updated_at,
        result_updated_by=metadata.result_updated_by,
        gherkin=metadata.gherkin,
        test_data=metadata.test_data,
    )
