export const DEFAULT_SECURITY_PREFERENCES = {
  require_admin_2fa: false,
  session_timeout_minutes: 60,
  require_dual_approval: false,
  external_api_enabled: false,
  invite_expiration_hours: 168,
}

export function parseSecurityPreferences(rawValue) {
  if (!rawValue) return { ...DEFAULT_SECURITY_PREFERENCES }
  try {
    const parsed = JSON.parse(rawValue)
    return {
      ...DEFAULT_SECURITY_PREFERENCES,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    }
  } catch {
    return { ...DEFAULT_SECURITY_PREFERENCES }
  }
}

export function serializeSecurityPreferences(preferences) {
  return JSON.stringify({
    ...DEFAULT_SECURITY_PREFERENCES,
    ...(preferences && typeof preferences === 'object' ? preferences : {}),
  })
}
