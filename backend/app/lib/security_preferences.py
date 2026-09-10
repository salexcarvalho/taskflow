from __future__ import annotations

import json

DEFAULT_SECURITY_PREFERENCES: dict = {
    "require_admin_2fa": False,
    "session_timeout_minutes": 60,
    "require_dual_approval": False,
    "external_api_enabled": False,
    "invite_expiration_hours": 168,
}


def parse_security_preferences(raw_value: str | None) -> dict:
    """Parse a JSON-encoded security preferences string into a dict.

    Falls back to defaults for missing or invalid values.
    """
    if not raw_value:
        return dict(DEFAULT_SECURITY_PREFERENCES)
    try:
        parsed = json.loads(raw_value)
        if not isinstance(parsed, dict):
            return dict(DEFAULT_SECURITY_PREFERENCES)
        return {**DEFAULT_SECURITY_PREFERENCES, **parsed}
    except (json.JSONDecodeError, TypeError):
        return dict(DEFAULT_SECURITY_PREFERENCES)
