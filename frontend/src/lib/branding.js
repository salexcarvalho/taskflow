export const DEFAULT_SYSTEM_NAME = import.meta.env.VITE_FALLBACK_SYSTEM_NAME || 'Sistema'
export const DEFAULT_SYSTEM_VERSION = import.meta.env.VITE_APP_VERSION || 'none'
export const DEFAULT_FAVICON_URL = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Crect width=%2264%22 height=%2264%22 rx=%2214%22 fill=%22%230f766e%22/%3E%3Cpath d=%22M18 20h28M18 32h28M18 44h18%22 stroke=%22white%22 stroke-width=%226%22 stroke-linecap=%22round%22/%3E%3C/svg%3E'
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
    primaryColor: payload.primary_color || '#0f766e',
    systemVersion: payload.system_version || '',
  }
}

export function getLogoUrl(branding, targetTheme = 'light') {
  if (!branding) return ''
  if (targetTheme === 'dark') {
    return branding.logoDarkDataUrl || branding.logoLightDataUrl || branding.logoDataUrl || ''
  }
  return branding.logoLightDataUrl || branding.logoDarkDataUrl || branding.logoDataUrl || ''
}

export function getFaviconUrl(branding) {
  return branding?.iconDataUrl || DEFAULT_FAVICON_URL
}
