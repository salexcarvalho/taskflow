from contextlib import asynccontextmanager
import asyncio
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from sqlalchemy import text

from app.database import engine, init_db, SessionLocal
from app.config import settings
from app.routers import (
    auth,
    users,
    boards,
    tasks,
    plans,
    projects,
    dashboard,
    reports,
    workspaces,
    focus,
    ai,
    billing,
    clients,
    rbac,
    audit,
    notifications,
    legal_documents,
    test_scenarios,
)
from app.mcp.server import router as mcp_router
from app.middleware.legal_acceptance import LegalAcceptanceMiddleware
from app.services.bootstrap_service import ensure_default_admin
from app.services.metrics_service import MetricsMiddleware, metrics
from app.services.notification_service import process_outbox_batch


async def _run_notification_outbox_worker(stop_event: asyncio.Event) -> None:
    while not stop_event.is_set():
        db = SessionLocal()
        try:
            process_outbox_batch(
                db,
                limit=settings.NOTIFICATION_OUTBOX_WORKER_BATCH_SIZE,
            )
            db.commit()
        except Exception:
            db.rollback()
        finally:
            db.close()

        try:
            await asyncio.wait_for(
                stop_event.wait(),
                timeout=max(5, settings.NOTIFICATION_OUTBOX_WORKER_INTERVAL_SECONDS),
            )
        except asyncio.TimeoutError:
            continue


@asynccontextmanager
async def lifespan(app: FastAPI):
    worker_stop_event: asyncio.Event | None = None
    worker_task: asyncio.Task | None = None

    if settings.AUTO_INIT_DB:
        init_db()
    seed_admin()

    if settings.NOTIFICATION_OUTBOX_WORKER_ENABLED:
        worker_stop_event = asyncio.Event()
        worker_task = asyncio.create_task(
            _run_notification_outbox_worker(worker_stop_event)
        )

    yield

    if worker_stop_event and worker_task:
        worker_stop_event.set()
        await worker_task


app = FastAPI(
    title="Sistema API",
    description="Sistema de Gestão de Tarefas e Planejamento",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

uploads_dir = Path(settings.UPLOADS_DIR).resolve()
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/api/v1/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.add_middleware(LegalAcceptanceMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in settings.BACKEND_CORS_ORIGINS.split(",")
        if origin.strip()
    ],
    allow_origin_regex=settings.BACKEND_CORS_ALLOW_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(MetricsMiddleware)

app.include_router(auth.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(boards.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(plans.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(reports.router, prefix="/api/v1")
app.include_router(workspaces.router, prefix="/api/v1")
app.include_router(focus.router, prefix="/api/v1")
app.include_router(ai.router, prefix="/api/v1")
app.include_router(billing.router, prefix="/api/v1")
app.include_router(clients.router, prefix="/api/v1")
app.include_router(rbac.router, prefix="/api/v1")
app.include_router(audit.router, prefix="/api/v1")
app.include_router(notifications.router, prefix="/api/v1")
app.include_router(legal_documents.router, prefix="/api/v1")
app.include_router(test_scenarios.router, prefix="/api/v1")
app.include_router(mcp_router, prefix="/api/v1/mcp")


def seed_admin():
    if not settings.ENABLE_DEFAULT_ADMIN_SEED:
        return
    if not settings.DEFAULT_ADMIN_EMAIL or not settings.DEFAULT_ADMIN_PASSWORD:
        return

    db = SessionLocal()
    try:
        ensure_default_admin(db)
    finally:
        db.close()


@app.get("/")
def root():
    return {"message": "Sistema API", "version": "1.0.0"}


@app.get("/health")
def health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "healthy", "database": "reachable"}


@app.get("/metrics", response_class=PlainTextResponse, include_in_schema=False)
def get_metrics():
    return metrics.render_prometheus()
