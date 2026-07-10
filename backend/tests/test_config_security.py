from app.config import _is_development, _is_unsafe_secret


def test_only_explicit_local_environments_are_treated_as_development():
    assert _is_development("development") is True
    assert _is_development("testing") is True
    assert _is_development("staging") is False
    assert _is_development("") is False


def test_production_secret_validation_rejects_common_placeholders():
    assert _is_unsafe_secret("change-me-in-production") is True
    assert _is_unsafe_secret("replace-me-with-a-strong-random-secret-before-any-deploy") is True
    assert _is_unsafe_secret("short-secret") is True
    assert _is_unsafe_secret("f2e56f81d46a4c53bd280f763bd880166c8db9978ce54549") is False
