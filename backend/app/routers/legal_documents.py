from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.legal import (
    AcceptanceStatusResponse,
    LegalAcceptanceCreate,
    LegalAcceptanceResponse,
    LegalDocumentCreate,
    LegalDocumentListResponse,
    LegalDocumentResponse,
    LegalDocumentSummary,
    LegalDocumentUpdate,
)
from app.services import legal_document_service as svc
from app.services.authorization_service import (
    get_current_user_dep,
    require_admin,
)

router = APIRouter(prefix="/legal", tags=["legal"])

# ── Endpoints públicos ────────────────────────────────────────────────────────


@router.get("/documents", response_model=list[LegalDocumentResponse])
def list_published_documents(db: Session = Depends(get_db)):
    """Retorna todos os documentos legais publicados (público)."""
    return svc.list_all_published_documents(db)


@router.get("/documents/{document_key}", response_model=LegalDocumentResponse)
def get_published_document(
    document_key: str,
    db: Session = Depends(get_db),
):
    """Retorna o documento legal publicado para a chave informada (público)."""
    doc = svc.get_published_document(db, document_key)
    if doc is None:
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nenhum documento publicado encontrado para esta chave",
        )
    return doc


# ── Endpoints admin ───────────────────────────────────────────────────────────


@router.get(
    "/admin/documents",
    response_model=LegalDocumentListResponse,
    dependencies=[Depends(require_admin)],
)
def admin_list_documents(
    document_key: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Lista todas as versões de documentos legais (admin)."""
    items = svc.list_all_versions(db, document_key=document_key, status_filter=status)
    return LegalDocumentListResponse(
        items=[LegalDocumentSummary.model_validate(i) for i in items],
        total=len(items),
    )


@router.get(
    "/admin/documents/{doc_id}",
    response_model=LegalDocumentResponse,
    dependencies=[Depends(require_admin)],
)
def admin_get_document(doc_id: int, db: Session = Depends(get_db)):
    """Retorna um documento legal pelo ID (admin, inclui rascunhos)."""
    return svc.get_document_by_id(db, doc_id)


@router.post(
    "/admin/documents",
    response_model=LegalDocumentResponse,
    status_code=201,
)
def admin_create_document(
    payload: LegalDocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Cria uma nova versão (rascunho) de documento legal (admin)."""
    return svc.create_document(db, payload, current_user)


@router.put(
    "/admin/documents/{doc_id}",
    response_model=LegalDocumentResponse,
)
def admin_update_document(
    doc_id: int,
    payload: LegalDocumentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Atualiza um rascunho de documento legal (admin)."""
    return svc.update_document(db, doc_id, payload, current_user)


@router.post(
    "/admin/documents/{doc_id}/publish",
    response_model=LegalDocumentResponse,
)
def admin_publish_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Publica um rascunho e arquiva a versão publicada anterior (admin)."""
    return svc.publish_document(db, doc_id, current_user)


@router.post(
    "/admin/documents/{doc_id}/archive",
    response_model=LegalDocumentResponse,
)
def admin_archive_document(
    doc_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Arquiva manualmente um documento legal (admin)."""
    return svc.archive_document(db, doc_id, current_user)


# ── Endpoints autenticados (aceitação) ───────────────────────────────────────


@router.get("/acceptance-status", response_model=AcceptanceStatusResponse)
def acceptance_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    """Verifica se o usuário autenticado precisa aceitar algum documento legal."""
    requires, pending = svc.get_acceptance_status(db, current_user)
    return AcceptanceStatusResponse(requires_acceptance=requires, pending=pending)


@router.post("/accept", response_model=LegalAcceptanceResponse, status_code=201)
def accept_document(
    payload: LegalAcceptanceCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    """Registra a aceitação de um documento legal pelo usuário autenticado."""
    # IP via header de proxy ou conexão direta
    forwarded_for = request.headers.get("X-Forwarded-For")
    ip = (
        forwarded_for.split(",")[-1].strip()
        if forwarded_for
        else (request.client.host if request.client else None)
    )
    # Prefere user_agent informado pelo cliente; fallback para header HTTP
    user_agent = payload.user_agent or request.headers.get("User-Agent")

    return svc.record_acceptance(
        db,
        user=current_user,
        legal_document_id=payload.legal_document_id,
        ip_address=ip,
        user_agent=user_agent,
    )
