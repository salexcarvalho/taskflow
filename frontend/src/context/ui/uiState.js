import { DEFAULT_PRIMARY_COLOR } from '../../lib/branding'

const LEGACY_STORAGE_PREFIX = ['task', 'flow'].join('').toLowerCase()

export const THEME_KEY = 'system_theme'
export const PREFERENCES_KEY = 'system_preferences'
export const FAVORITES_KEY = 'system_favorites'
export const BRANDING_KEY = 'system_branding'

export const defaultPreferences = {
  notificationsEnabled: true,
  focusAlert30Enabled: true,
  focusAlert60Enabled: true,
  timerAutoStart: false,
}

export function readJsonStorage(key, fallback) {
  try {
    const legacyKey = key.replace(/^system_/, `${LEGACY_STORAGE_PREFIX}_`)
    const raw = localStorage.getItem(key) || localStorage.getItem(legacyKey)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function readStoredTheme() {
  const stored = localStorage.getItem(THEME_KEY) || localStorage.getItem(`${LEGACY_STORAGE_PREFIX}_theme`)
  if (stored === 'dark' || stored === 'light') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function getWorkspaceKey(workspaceId) {
  return workspaceId ? String(workspaceId) : 'global'
}

export function buildWorkspaceBranding(settings) {
  return {
    name: settings.name,
    logoDataUrl: settings.branding_logo_url || '',
    logoLightDataUrl: settings.branding_logo_light_url || settings.branding_logo_url || '',
    logoDarkDataUrl: settings.branding_logo_dark_url || '',
    iconDataUrl: settings.branding_icon_url || '',
    primaryColor: settings.branding_primary_color || DEFAULT_PRIMARY_COLOR,
    primaryGradientStart: settings.branding_primary_gradient_start || settings.branding_gradient_start || '',
    primaryGradientEnd: settings.branding_primary_gradient_end || settings.branding_gradient_end || '',
    systemName: settings.branding_system_name || '',
    systemVersion: settings.branding_system_version || '',
  }
}

export function mergeFocusPreferences(currentPreferences, serializedPreferences) {
  if (!serializedPreferences) return currentPreferences

  try {
    const parsed = JSON.parse(serializedPreferences)
    return {
      ...currentPreferences,
      focusAlert30Enabled: parsed.alert30 ?? currentPreferences.focusAlert30Enabled,
      focusAlert60Enabled: parsed.alert60 ?? currentPreferences.focusAlert60Enabled,
      timerAutoStart: parsed.autoStart ?? currentPreferences.timerAutoStart,
    }
  } catch {
    return currentPreferences
  }
}

export function mapRemoteFavorites(favoritesRemote) {
  return favoritesRemote.map((item) => ({
    favorite_id: item.favorite_id,
    type: item.item_type,
    id: item.item_id,
    label: item.label,
    path: item.path || '/',
  }))
}

export function getActiveBranding(activeWorkspaceId, brandingByWorkspace, publicBranding) {
  const activeBranding = activeWorkspaceId ? brandingByWorkspace[String(activeWorkspaceId)] : null
  return activeBranding || publicBranding
}