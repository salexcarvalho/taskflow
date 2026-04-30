export const DEFAULT_SYSTEM_NAME = import.meta.env.VITE_FALLBACK_SYSTEM_NAME || 'Planivus'
export const DEFAULT_SYSTEM_VERSION = import.meta.env.VITE_APP_VERSION || 'none'
export const DEFAULT_LOGO_LIGHT_URL = import.meta.env.VITE_FALLBACK_LOGO_LIGHT_URL || '/logo_vertical.png'
export const DEFAULT_LOGO_DARK_URL = import.meta.env.VITE_FALLBACK_LOGO_DARK_URL || '/logo_vertical_branco.png'
export const DEFAULT_FAVICON_URL = import.meta.env.VITE_FALLBACK_FAVICON_URL || '/icon_branco.png'
export const DEFAULT_PRIMARY_COLOR = import.meta.env.VITE_FALLBACK_PRIMARY_COLOR || '#2563eb'
export const DEFAULT_PRIMARY_GRADIENT_START = import.meta.env.VITE_FALLBACK_PRIMARY_GRADIENT_START || '#3b82f6'
export const DEFAULT_PRIMARY_GRADIENT_END = import.meta.env.VITE_FALLBACK_PRIMARY_GRADIENT_END || '#7c3aed'
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'suporte@example.com'
export const SALES_EMAIL = import.meta.env.VITE_SALES_EMAIL || 'vendas@example.com'
const LEGACY_SYSTEM_NAME = ['Task', 'Flow'].join('')

export function mailto(email, subject) {
  const encodedSubject = subject ? `?subject=${encodeURIComponent(subject)}` : ''
  return `mailto:${email}${encodedSubject}`
}

export function getSystemName(branding) {
  return String(branding?.systemName || branding?.fallbackName || '').trim() || DEFAULT_SYSTEM_NAME
}

export function getSystemVersion(branding) {
  return String(branding?.systemVersion || '').trim() || DEFAULT_SYSTEM_VERSION
}

export function formatSystemVersion(version) {
  const value = String(version || '').trim()
  if (!value || value === 'none') return 'none'
  return value.toLowerCase().startsWith('v') ? value : `v${value}`
}

export function replaceSystemName(text, systemName) {
  return String(text || '').replaceAll(LEGACY_SYSTEM_NAME, systemName || DEFAULT_SYSTEM_NAME)
}

export function normalizeBrandingPayload(payload) {
  if (!payload) return null
  return {
    systemName: payload.system_name || '',
    fallbackName: payload.fallback_name || DEFAULT_SYSTEM_NAME,
    logoDataUrl: payload.logo_url || payload.logo_light_url || '',
    logoLightDataUrl: payload.logo_light_url || payload.logo_url || '',
    logoDarkDataUrl: payload.logo_dark_url || '',
    iconDataUrl: payload.favicon_url || '',
    primaryColor: payload.primary_color || DEFAULT_PRIMARY_COLOR,
    primaryGradientStart: payload.primary_gradient_start || payload.gradient_start || '',
    primaryGradientEnd: payload.primary_gradient_end || payload.gradient_end || '',
    systemVersion: payload.system_version || '',
  }
}

export function getLogoUrl(branding, targetTheme = 'light') {
  if (targetTheme === 'dark') {
    return branding?.logoDarkDataUrl || branding?.logoLightDataUrl || branding?.logoDataUrl || DEFAULT_LOGO_DARK_URL
  }
  return branding?.logoLightDataUrl || branding?.logoDataUrl || branding?.logoDarkDataUrl || DEFAULT_LOGO_LIGHT_URL
}

export function getFaviconUrl(branding) {
  return branding?.iconDataUrl || DEFAULT_FAVICON_URL
}
