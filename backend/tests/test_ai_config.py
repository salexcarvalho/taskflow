from app.models.ai import AIProvider
from app.models.user import User
from app.routers import ai as ai_router
from app.schemas.ai import AIConfigUpdate
from app.services import ai_service
from app.services.auth_service import get_password_hash


def create_user(db_session, name: str, email: str, password: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash(password),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def test_ai_config_can_be_saved_and_masked(db_session):
    admin = create_user(db_session, "Super Admin", "super-ai@test.com", "password123", role="super_admin")

    payload = AIConfigUpdate(
        provider="openrouter",
        base_url="https://openrouter.ai/api/v1",
        default_model="google/gemini-2.0-flash-exp-1219",
        enabled=True,
        api_key="test-openrouter-key-123456",
    )

    updated = ai_router.update_config(payload, db_session, admin)
    loaded = ai_router.get_config(db_session, admin)

    assert updated.provider == "openrouter"
    assert updated.configured is True
    assert updated.has_api_key is True
    assert updated.masked_api_key is not None
    assert loaded.provider == "openrouter"
    assert loaded.base_url == "https://openrouter.ai/api/v1"
    assert loaded.default_model == "google/gemini-2.0-flash-exp-1219"



def test_ai_config_switches_active_provider(db_session):
    admin = create_user(db_session, "Super Admin", "switch-ai@test.com", "password123", role="super_admin")

    ai_router.update_config(
        AIConfigUpdate(
            provider="openrouter",
            base_url="https://openrouter.ai/api/v1",
            default_model="google/gemini-2.0-flash-exp-1219",
            enabled=True,
            api_key="test-openrouter-key-123456",
        ),
        db_session,
        admin,
    )
    ai_router.update_config(
        AIConfigUpdate(
            provider="ollama",
            base_url="http://localhost:11434",
            default_model="llama3.2",
            enabled=True,
        ),
        db_session,
        admin,
    )

    providers = {row.name: row for row in db_session.query(AIProvider).all()}
    assert providers["openrouter"].enabled == 0
    assert providers["ollama"].enabled == 1
    assert providers["ollama"].api_key is None

    loaded = ai_router.get_config(db_session, admin)
    assert loaded.provider == "ollama"
    assert loaded.base_url == "http://localhost:11434"
    assert loaded.default_model == "llama3.2"
    assert loaded.configured is True


def test_call_ai_with_ollama_returns_content(db_session, monkeypatch):
    admin = create_user(db_session, "Super Admin", "ollama-call@test.com", "password123", role="super_admin")

    ai_router.update_config(
        AIConfigUpdate(
            provider="ollama",
            base_url="http://localhost:11434",
            default_model="gemma4:latest",
            enabled=True,
        ),
        db_session,
        admin,
    )

    class FakeResponse:
        status_code = 200

        def json(self):
            return {"message": {"content": '{"value":"OK"}'}}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def post(self, url, json):
            assert url == "http://localhost:11434/api/chat"
            assert json["model"] == "gemma4:latest"
            assert json["stream"] is False
            return FakeResponse()

    monkeypatch.setattr(ai_service.httpx, "Client", FakeClient)

    result = ai_service.call_ai(
        db_session,
        "You are a concise assistant.",
        "Responda apenas com um JSON simples.",
    )

    assert result["provider"] == "ollama"
    assert result["model"] == "gemma4:latest"
    assert "fallback" not in result
    assert result["content"] == '{"value":"OK"}'
    assert result["input_hash"]


def test_ai_health_check_with_ollama_uses_selected_model(db_session, monkeypatch):
    admin = create_user(db_session, "Super Admin", "ollama-health@test.com", "password123", role="super_admin")

    ai_router.update_config(
        AIConfigUpdate(
            provider="ollama",
            base_url="http://localhost:11434",
            default_model="gemma4:latest",
            enabled=True,
        ),
        db_session,
        admin,
    )

    class FakeResponse:
        status_code = 500
        text = '{"error":"model requires more system memory"}'

    class FakeClient:
        def __init__(self, *args, **kwargs):
            self.timeout = kwargs.get("timeout")

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def post(self, url, json):
            assert url == "http://localhost:11434/api/chat"
            assert json["model"] == "gemma4:latest"
            return FakeResponse()

    monkeypatch.setattr(ai_service.httpx, "Client", FakeClient)

    result = ai_service.check_ai_health(db_session)

    assert result["status"] == "error"
    assert result["provider"] == "ollama"
    assert result["model"] == "gemma4:latest"
    assert "memory" in result["error"]
