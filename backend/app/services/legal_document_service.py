from datetime import UTC, datetime
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.legal import (
    LegalDocument,
    UserLegalAcceptance,
    STATUS_DRAFT,
    STATUS_PUBLISHED,
    STATUS_ARCHIVED,
    VALID_DOCUMENT_KEYS,
)
from app.models.user import User
from app.schemas.legal import (
    LegalDocumentCreate,
    LegalDocumentUpdate,
    PendingAcceptanceItem,
)


# ── Public reads ─────────────────────────────────────────────────────────────

def get_published_document(db: Session, document_key: str) -> Optional[LegalDocument]:
    """Retorna o documento publicado atual para a chave especificada."""
    if document_key not in VALID_DOCUMENT_KEYS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Chave de documento inválida. Valores aceitos: {sorted(VALID_DOCUMENT_KEYS)}",
        )
    return (
        db.query(LegalDocument)
        .filter(
            LegalDocument.document_key == document_key,
            LegalDocument.status == STATUS_PUBLISHED,
        )
        .order_by(LegalDocument.published_at.desc())
        .first()
    )


def list_all_published_documents(db: Session) -> list[LegalDocument]:
    """Retorna o documento publicado mais recente de cada chave."""
    result = []
    for key in sorted(VALID_DOCUMENT_KEYS):
        doc = get_published_document(db, key)
        if doc:
            result.append(doc)
    return result


# ── Admin reads ───────────────────────────────────────────────────────────────

def list_all_versions(
    db: Session,
    document_key: Optional[str] = None,
    status_filter: Optional[str] = None,
) -> list[LegalDocument]:
    query = db.query(LegalDocument)
    if document_key:
        if document_key not in VALID_DOCUMENT_KEYS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Chave de documento inválida. Valores aceitos: {sorted(VALID_DOCUMENT_KEYS)}",
            )
        query = query.filter(LegalDocument.document_key == document_key)
    if status_filter:
        query = query.filter(LegalDocument.status == status_filter)
    return query.order_by(LegalDocument.created_at.desc()).all()


def get_document_by_id(db: Session, doc_id: int) -> LegalDocument:
    doc = db.query(LegalDocument).filter(LegalDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Documento legal não encontrado",
        )
    return doc


# ── Admin writes ──────────────────────────────────────────────────────────────

def create_document(
    db: Session,
    payload: LegalDocumentCreate,
    current_user: User,
) -> LegalDocument:
    doc = LegalDocument(
        document_key=payload.document_key,
        title=payload.title,
        content=payload.content,
        version=payload.version,
        status=STATUS_DRAFT,
        created_by=current_user.id,
        updated_by=current_user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def update_document(
    db: Session,
    doc_id: int,
    payload: LegalDocumentUpdate,
    current_user: User,
) -> LegalDocument:
    doc = get_document_by_id(db, doc_id)
    if doc.status != STATUS_DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Apenas documentos em rascunho podem ser editados",
        )
    if payload.title is not None:
        doc.title = payload.title
    if payload.content is not None:
        doc.content = payload.content
    if payload.version is not None:
        doc.version = payload.version
    doc.updated_by = current_user.id
    db.commit()
    db.refresh(doc)
    return doc


def publish_document(
    db: Session,
    doc_id: int,
    current_user: User,
) -> LegalDocument:
    doc = get_document_by_id(db, doc_id)
    if doc.status == STATUS_PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Documento já está publicado",
        )
    if doc.status == STATUS_ARCHIVED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Documentos arquivados não podem ser publicados diretamente. Crie uma nova versão.",
        )

    # Arquiva a versão publicada anterior desta chave
    previous_published = (
        db.query(LegalDocument)
        .filter(
            LegalDocument.document_key == doc.document_key,
            LegalDocument.status == STATUS_PUBLISHED,
            LegalDocument.id != doc.id,
        )
        .all()
    )
    for prev in previous_published:
        prev.status = STATUS_ARCHIVED

    doc.status = STATUS_PUBLISHED
    doc.published_at = datetime.now(UTC).replace(tzinfo=None)
    doc.updated_by = current_user.id
    db.commit()
    db.refresh(doc)
    return doc


def archive_document(
    db: Session,
    doc_id: int,
    current_user: User,
) -> LegalDocument:
    doc = get_document_by_id(db, doc_id)
    if doc.status == STATUS_ARCHIVED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Documento já está arquivado",
        )
    doc.status = STATUS_ARCHIVED
    doc.updated_by = current_user.id
    db.commit()
    db.refresh(doc)
    return doc


# ── Acceptance ────────────────────────────────────────────────────────────────

def record_acceptance(
    db: Session,
    user: User,
    legal_document_id: int,
    ip_address: Optional[str],
    user_agent: Optional[str],
) -> UserLegalAcceptance:
    doc = get_document_by_id(db, legal_document_id)
    if doc.status != STATUS_PUBLISHED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Só é possível aceitar documentos publicados",
        )

    existing = (
        db.query(UserLegalAcceptance)
        .filter(
            UserLegalAcceptance.user_id == user.id,
            UserLegalAcceptance.legal_document_id == legal_document_id,
        )
        .first()
    )
    if existing:
        return existing

    acceptance = UserLegalAcceptance(
        user_id=user.id,
        legal_document_id=doc.id,
        document_key=doc.document_key,
        version=doc.version,
        accepted_at=datetime.now(UTC).replace(tzinfo=None),
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.add(acceptance)
    db.commit()
    db.refresh(acceptance)
    return acceptance


def get_acceptance_status(
    db: Session,
    user: User,
) -> tuple[bool, list[PendingAcceptanceItem]]:
    """
    Retorna (requires_acceptance, pending_items).
    Um documento requer aceitação se estiver publicado e o usuário ainda
    não tiver aceitado esta versão específica.
    """
    pending: list[PendingAcceptanceItem] = []
    published_docs = list_all_published_documents(db)

    for doc in published_docs:
        accepted = (
            db.query(UserLegalAcceptance)
            .filter(
                UserLegalAcceptance.user_id == user.id,
                UserLegalAcceptance.legal_document_id == doc.id,
            )
            .first()
        )
        if not accepted:
            pending.append(
                PendingAcceptanceItem(
                    document_key=doc.document_key,
                    document_id=doc.id,
                    title=doc.title,
                    version=doc.version,
                    content=doc.content,
                )
            )

    return bool(pending), pending
