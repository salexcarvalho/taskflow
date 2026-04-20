from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db, SessionLocal
from app.config import settings
from app.routers import (
    auth,
    users,
    boards,
    tasks,
    plans,
    projects,
    dashboard,
    workspaces,
    focus,
    ai,
    billing,
    rbac,
    audit,
    notifications,
)
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.services.auth_service import get_password_hash


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.AUTO_INIT_DB:
        init_db()
    seed_admin()
    yield


app = FastAPI(
    title="TaskFlow API",
    description="Sistema de Gestão de Tarefas e Planejamento",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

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

app.include_router(auth.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(boards.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(plans.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(workspaces.router, prefix="/api/v1")
app.include_router(focus.router, prefix="/api/v1")
app.include_router(ai.router, prefix="/api/v1")
app.include_router(billing.router, prefix="/api/v1")
app.include_router(rbac.router, prefix="/api/v1")
app.include_router(audit.router, prefix="/api/v1")
app.include_router(notifications.router, prefix="/api/v1")


def seed_admin():
    if not settings.ENABLE_DEFAULT_ADMIN_SEED:
        return
    if not settings.DEFAULT_ADMIN_EMAIL or not settings.DEFAULT_ADMIN_PASSWORD:
        return

    db = SessionLocal()
    try:
        admin_user = None
        existing = (
            db.query(User).filter(User.email == settings.DEFAULT_ADMIN_EMAIL).first()
        )
        if not existing:
            admin = User(
                name="Administrador",
                email=settings.DEFAULT_ADMIN_EMAIL,
                password_hash=get_password_hash(settings.DEFAULT_ADMIN_PASSWORD),
                role="super_admin",
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)
            admin_user = admin
        elif existing.role == "admin":
            # Migração suave de ambiente legado para perfil SaaS com super_admin de plataforma.
            existing.role = "super_admin"
            db.commit()
            db.refresh(existing)
            admin_user = existing
        else:
            admin_user = existing

        # Garante workspace/membership operacional para não quebrar UX do usuário seed.
        has_membership = (
            db.query(WorkspaceMember)
            .filter(
                WorkspaceMember.user_id == admin_user.id,
                WorkspaceMember.status == MemberStatus.ACTIVE.value,
            )
            .count()
            > 0
        )
        if not has_membership:
            base_slug = f"default-{admin_user.id}"
            slug = base_slug
            suffix = 1
            while db.query(Workspace).filter(Workspace.slug == slug).first():
                suffix += 1
                slug = f"{base_slug}-{suffix}"

            workspace = Workspace(
                name="Default Workspace",
                slug=slug,
                description="Workspace inicial criado automaticamente para o usuário seed.",
                owner_id=admin_user.id,
                is_active=1,
            )
            db.add(workspace)
            db.commit()
            db.refresh(workspace)

            membership = WorkspaceMember(
                workspace_id=workspace.id,
                user_id=admin_user.id,
                role=MemberRole.OWNER.value,
                status=MemberStatus.ACTIVE.value,
                invited_by=admin_user.id,
            )
            db.add(membership)
            db.commit()
    finally:
        db.close()


@app.get("/")
def root():
    return {"message": "TaskFlow API", "version": "1.0.0"}


@app.get("/health")
def health():
    return {"status": "healthy"}
