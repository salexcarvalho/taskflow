"""
Testes para a feature de documentos legais (backend).

Cobre:
- Service: CRUD, publicação, arquivamento, aceitação, status de aceitação
- Router: endpoints públicos, admin e autenticados
"""

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.database import get_db
from app.main import app
from app.models.legal import (
    LegalDocument,
    STATUS_DRAFT,
    STATUS_PUBLISHED,
    STATUS_ARCHIVED,
    DOCUMENT_KEY_TERMS,
    DOCUMENT_KEY_PRIVACY,
)
from app.models.user import User
from app.schemas.legal import LegalDocumentCreate, LegalDocumentUpdate
from app.services import legal_document_service as svc
from app.services.auth_service import create_access_token, get_password_hash
from app.middleware import legal_acceptance as legal_middleware


# ────────────────────────────────────────────────────────────────────────────
# Helpers
# ────────────────────────────────────────────────────────────────────────────

def make_user(db, email="admin@example.com", role="super_admin"):
    user = User(
        name="Test Admin",
        email=email,
        password_hash=get_password_hash("password123"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_doc(db, user, doc_key=DOCUMENT_KEY_TERMS, status=STATUS_DRAFT, version="1.0"):
    doc = LegalDocument(
        document_key=doc_key,
        title="Termos de Uso",
        content="Conteúdo de exemplo para teste.",
        version=version,
        status=status,
        created_by=user.id,
        updated_by=user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def auth_headers(user: User):
    token = create_access_token({"sub": str(user.id)})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def client(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()


# ────────────────────────────────────────────────────────────────────────────
# Service: publicação e arquivamento
# ────────────────────────────────────────────────────────────────────────────

class TestPublishDocument:
    def test_publish_draft_succeeds(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user)
        published = svc.publish_document(db_session, doc.id, user)
        assert published.status == STATUS_PUBLISHED
        assert published.published_at is not None

    def test_publish_archives_previous(self, db_session):
        user = make_user(db_session)
        old = make_doc(db_session, user, status=STATUS_PUBLISHED, version="1.0")
        new = make_doc(db_session, user, status=STATUS_DRAFT, version="2.0")
        svc.publish_document(db_session, new.id, user)
        db_session.refresh(old)
        assert old.status == STATUS_ARCHIVED

    def test_publish_already_published_raises(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_PUBLISHED)
        with pytest.raises(HTTPException) as exc:
            svc.publish_document(db_session, doc.id, user)
        assert exc.value.status_code == 409

    def test_publish_archived_raises(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_ARCHIVED)
        with pytest.raises(HTTPException) as exc:
            svc.publish_document(db_session, doc.id, user)
        assert exc.value.status_code == 409

    def test_archive_published_doc(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_PUBLISHED)
        archived = svc.archive_document(db_session, doc.id, user)
        assert archived.status == STATUS_ARCHIVED

    def test_archive_already_archived_raises(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_ARCHIVED)
        with pytest.raises(HTTPException) as exc:
            svc.archive_document(db_session, doc.id, user)
        assert exc.value.status_code == 409


class TestCreateAndUpdateDocument:
    def test_create_document(self, db_session):
        user = make_user(db_session)
        payload = LegalDocumentCreate(
            document_key=DOCUMENT_KEY_PRIVACY,
            title="Política de Privacidade",
            content="Conteúdo de privacidade.",
            version="1.0",
        )
        doc = svc.create_document(db_session, payload, user)
        assert doc.status == STATUS_DRAFT
        assert doc.created_by == user.id

    def test_update_draft(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user)
        payload = LegalDocumentUpdate(title="Novo Título", version="1.1")
        updated = svc.update_document(db_session, doc.id, payload, user)
        assert updated.title == "Novo Título"
        assert updated.version == "1.1"

    def test_update_published_raises(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_PUBLISHED)
        payload = LegalDocumentUpdate(title="Novo Título")
        with pytest.raises(HTTPException) as exc:
            svc.update_document(db_session, doc.id, payload, user)
        assert exc.value.status_code == 409

    def test_invalid_doc_key_raises(self, db_session):
        with pytest.raises(Exception):
            LegalDocumentCreate(
                document_key="invalid_key",
                title="X",
                content="Y" * 10,
                version="1.0",
            )


class TestGetPublishedDocument:
    def test_returns_published_doc(self, db_session):
        user = make_user(db_session)
        make_doc(db_session, user, status=STATUS_PUBLISHED)
        doc = svc.get_published_document(db_session, DOCUMENT_KEY_TERMS)
        assert doc is not None
        assert doc.status == STATUS_PUBLISHED

    def test_returns_none_when_no_published(self, db_session):
        make_user(db_session)
        doc = svc.get_published_document(db_session, DOCUMENT_KEY_TERMS)
        assert doc is None

    def test_invalid_key_raises(self, db_session):
        with pytest.raises(HTTPException) as exc:
            svc.get_published_document(db_session, "invalid_key")
        assert exc.value.status_code == 400


# ────────────────────────────────────────────────────────────────────────────
# Service: aceitação
# ────────────────────────────────────────────────────────────────────────────

class TestAcceptance:
    def test_record_acceptance(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_PUBLISHED)
        acceptance = svc.record_acceptance(
            db_session, user, doc.id, ip_address="127.0.0.1", user_agent="Test/1.0"
        )
        assert acceptance.user_id == user.id
        assert acceptance.legal_document_id == doc.id
        assert acceptance.ip_address == "127.0.0.1"

    def test_idempotent_acceptance(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_PUBLISHED)
        a1 = svc.record_acceptance(db_session, user, doc.id, "127.0.0.1", "UA")
        a2 = svc.record_acceptance(db_session, user, doc.id, "127.0.0.1", "UA")
        assert a1.id == a2.id

    def test_accept_unpublished_raises(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_DRAFT)
        with pytest.raises(HTTPException) as exc:
            svc.record_acceptance(db_session, user, doc.id, None, None)
        assert exc.value.status_code == 400

    def test_acceptance_status_requires_acceptance(self, db_session):
        user = make_user(db_session)
        make_doc(db_session, user, status=STATUS_PUBLISHED)
        requires, pending = svc.get_acceptance_status(db_session, user)
        assert requires is True
        assert len(pending) > 0

    def test_acceptance_status_no_pending_after_accept(self, db_session):
        user = make_user(db_session)
        doc = make_doc(db_session, user, status=STATUS_PUBLISHED)
        svc.record_acceptance(db_session, user, doc.id, None, None)
        requires, pending = svc.get_acceptance_status(db_session, user)
        assert requires is False
        assert len(pending) == 0


# ────────────────────────────────────────────────────────────────────────────
# Router: endpoints públicos
# ────────────────────────────────────────────────────────────────────────────

class TestPublicEndpoints:
    def test_list_published_empty(self, client):
        res = client.get("/api/v1/legal/documents")
        assert res.status_code == 200
        assert res.json() == []

    def test_get_published_document_not_found(self, client):
        res = client.get("/api/v1/legal/documents/terms_of_use")
        assert res.status_code == 404

    def test_get_published_document_found(self, client, db_session):
        user = make_user(db_session)
        make_doc(db_session, user, status=STATUS_PUBLISHED)
        res = client.get("/api/v1/legal/documents/terms_of_use")
        assert res.status_code == 200
        data = res.json()
        assert data["document_key"] == DOCUMENT_KEY_TERMS
        assert data["status"] == STATUS_PUBLISHED

    def test_invalid_key_returns_400(self, client):
        res = client.get("/api/v1/legal/documents/invalid_key")
        assert res.status_code == 400


# ────────────────────────────────────────────────────────────────────────────
# Router: endpoints admin
# ────────────────────────────────────────────────────────────────────────────

class TestAdminEndpoints:
    def test_create_document_requires_auth(self, client):
        res = client.post("/api/v1/legal/admin/documents", json={
            "document_key": "terms_of_use",
            "title": "TOS",
            "content": "Content here",
            "version": "1.0",
        })
        assert res.status_code in (401, 403)

    def test_create_document_requires_super_admin(self, client, db_session):
        member = make_user(db_session, email="member@x.com", role="member")
        res = client.post(
            "/api/v1/legal/admin/documents",
            json={"document_key": "terms_of_use", "title": "TOS", "content": "Content here", "version": "1.0"},
            headers=auth_headers(member),
        )
        assert res.status_code == 403

    def test_create_document_as_super_admin(self, client, db_session):
        admin = make_user(db_session)
        res = client.post(
            "/api/v1/legal/admin/documents",
            json={"document_key": "terms_of_use", "title": "TOS", "content": "Conteúdo de teste válido", "version": "1.0"},
            headers=auth_headers(admin),
        )
        assert res.status_code == 201
        assert res.json()["status"] == STATUS_DRAFT

    def test_publish_document_as_super_admin(self, client, db_session):
        admin = make_user(db_session)
        doc = make_doc(db_session, admin)
        res = client.post(f"/api/v1/legal/admin/documents/{doc.id}/publish", headers=auth_headers(admin))
        assert res.status_code == 200
        assert res.json()["status"] == STATUS_PUBLISHED

    def test_archive_document_as_super_admin(self, client, db_session):
        admin = make_user(db_session)
        doc = make_doc(db_session, admin, status=STATUS_PUBLISHED)
        res = client.post(f"/api/v1/legal/admin/documents/{doc.id}/archive", headers=auth_headers(admin))
        assert res.status_code == 200
        assert res.json()["status"] == STATUS_ARCHIVED

    def test_list_all_versions(self, client, db_session):
        admin = make_user(db_session)
        make_doc(db_session, admin, status=STATUS_DRAFT, version="1.0")
        make_doc(db_session, admin, status=STATUS_PUBLISHED, version="2.0")
        res = client.get("/api/v1/legal/admin/documents", headers=auth_headers(admin))
        assert res.status_code == 200
        assert res.json()["total"] == 2

    def test_list_filter_by_status(self, client, db_session):
        admin = make_user(db_session)
        make_doc(db_session, admin, status=STATUS_DRAFT, version="1.0")
        make_doc(db_session, admin, status=STATUS_PUBLISHED, version="2.0")
        res = client.get("/api/v1/legal/admin/documents?status=draft", headers=auth_headers(admin))
        assert res.status_code == 200
        assert res.json()["total"] == 1


# ────────────────────────────────────────────────────────────────────────────
# Router: endpoints de aceitação (autenticado)
# ────────────────────────────────────────────────────────────────────────────

class TestAcceptanceEndpoints:
    def test_pending_acceptance_blocks_protected_api(
        self, client, db_session, monkeypatch
    ):
        admin = make_user(db_session, email="legal-admin@test.com")
        document = make_doc(db_session, admin, status=STATUS_PUBLISHED)
        user = make_user(db_session, email="legal-user@test.com", role="member")
        monkeypatch.setattr(legal_middleware, "SessionLocal", lambda: db_session)

        blocked = client.get("/api/v1/workspaces", headers=auth_headers(user))
        assert blocked.status_code == 428
        assert blocked.json()["code"] == "legal_acceptance_required"

        svc.record_acceptance(db_session, user, document.id, "127.0.0.1", "test")
        allowed = client.get("/api/v1/workspaces", headers=auth_headers(user))
        assert allowed.status_code == 200

    def test_acceptance_status_unauthenticated(self, client):
        res = client.get("/api/v1/legal/acceptance-status")
        assert res.status_code in (401, 403)

    def test_acceptance_status_no_pending(self, client, db_session):
        user = make_user(db_session, email="u@x.com", role="member")
        res = client.get("/api/v1/legal/acceptance-status", headers=auth_headers(user))
        assert res.status_code == 200
        data = res.json()
        assert data["requires_acceptance"] is False
        assert data["pending"] == []

    def test_acceptance_status_with_pending(self, client, db_session):
        admin = make_user(db_session, email="admin@x.com")
        make_doc(db_session, admin, status=STATUS_PUBLISHED)
        user = make_user(db_session, email="user@x.com", role="member")
        res = client.get("/api/v1/legal/acceptance-status", headers=auth_headers(user))
        assert res.status_code == 200
        data = res.json()
        assert data["requires_acceptance"] is True
        assert len(data["pending"]) == 1

    def test_accept_document(self, client, db_session):
        admin = make_user(db_session, email="admin2@x.com")
        doc = make_doc(db_session, admin, status=STATUS_PUBLISHED)
        user = make_user(db_session, email="user2@x.com", role="member")
        res = client.post(
            "/api/v1/legal/accept",
            json={"legal_document_id": doc.id},
            headers=auth_headers(user),
        )
        assert res.status_code == 201
        assert res.json()["user_id"] == user.id

    def test_accept_unauthenticated(self, client, db_session):
        admin = make_user(db_session)
        doc = make_doc(db_session, admin, status=STATUS_PUBLISHED)
        res = client.post("/api/v1/legal/accept", json={"legal_document_id": doc.id})
        assert res.status_code in (401, 403)

    def test_accept_draft_returns_400(self, client, db_session):
        admin = make_user(db_session, email="adm3@x.com")
        doc = make_doc(db_session, admin, status=STATUS_DRAFT)
        user = make_user(db_session, email="u3@x.com", role="member")
        res = client.post(
            "/api/v1/legal/accept",
            json={"legal_document_id": doc.id},
            headers=auth_headers(user),
        )
        assert res.status_code == 400
