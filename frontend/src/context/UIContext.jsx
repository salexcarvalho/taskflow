import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import * as workspacesApi from '../api/workspaces'
import { getFaviconUrl, getLogoUrl, getSystemName, getSystemVersion, normalizeBrandingPayload } from '../lib/branding'

const UIContext = createContext(null)

const LEGACY_STORAGE_PREFIX = ['task', 'flow'].join('').toLowerCase()
const THEME_KEY = 'system_theme'
const PREFERENCES_KEY = 'system_preferences'
const FAVORITES_KEY = 'system_favorites'
const BRANDING_KEY = 'system_branding'

const defaultPreferences = {
  notificationsEnabled: true,
  focusAlert30Enabled: true,
  focusAlert60Enabled: true,
  timerAutoStart: false,
}

function readJsonStorage(key, fallback) {
  try {
    const legacyKey = key.replace(/^system_/, `${LEGACY_STORAGE_PREFIX}_`)
    const raw = localStorage.getItem(key) || localStorage.getItem(legacyKey)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function UIProvider({ children }) {
  const { activeWorkspaceId } = useAuth()
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY) || localStorage.getItem(`${LEGACY_STORAGE_PREFIX}_theme`)
    if (stored === 'dark' || stored === 'light') return stored
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  const [preferences, setPreferences] = useState(() => ({
    ...defaultPreferences,
    ...readJsonStorage(PREFERENCES_KEY, {}),
  }))

  const [favoritesByWorkspace, setFavoritesByWorkspace] = useState(() => readJsonStorage(FAVORITES_KEY, {}))
  const [brandingByWorkspace, setBrandingByWorkspace] = useState(() => readJsonStorage(BRANDING_KEY, {}))
  const [publicBranding, setPublicBranding] = useState(null)

  const workspaceKey = activeWorkspaceId ? String(activeWorkspaceId) : 'global'
  const favorites = useMemo(() => favoritesByWorkspace[workspaceKey] || [], [favoritesByWorkspace, workspaceKey])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
  }, [preferences])

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoritesByWorkspace))
  }, [favoritesByWorkspace])

  useEffect(() => {
    localStorage.setItem(BRANDING_KEY, JSON.stringify(brandingByWorkspace))
  }, [brandingByWorkspace])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const setPreference = useCallback((key, value) => {
    setPreferences((prev) => ({ ...prev, [key]: value }))
  }, [])

  const isFavorite = useCallback((type, id) => {
    return favorites.some((item) => item.type === type && item.id === id)
  }, [favorites])

  const toggleFavorite = useCallback((item) => {
    setFavoritesByWorkspace((prev) => {
      const list = prev[workspaceKey] || []
      const exists = list.find((entry) => entry.type === item.type && entry.id === item.id)

      if (exists) {
        if (activeWorkspaceId && exists.favorite_id) {
          workspacesApi.deleteWorkspaceFavorite(activeWorkspaceId, exists.favorite_id).catch(() => undefined)
        }
        return {
          ...prev,
          [workspaceKey]: list.filter((entry) => !(entry.type === item.type && entry.id === item.id)),
        }
      }

      const optimistic = {
        ...item,
        type: item.type,
        id: item.id,
      }

      if (activeWorkspaceId) {
        workspacesApi.createWorkspaceFavorite(activeWorkspaceId, {
          item_type: item.type,
          item_id: item.id,
          label: item.label,
          path: item.path || null,
        }).then((saved) => {
          setFavoritesByWorkspace((current) => {
            const currentList = current[workspaceKey] || []
            return {
              ...current,
              [workspaceKey]: currentList.map((entry) => (
                entry.type === item.type && entry.id === item.id
                  ? {
                    ...entry,
                    favorite_id: saved.favorite_id,
                  }
                  : entry
              )),
            }
          })
        }).catch(() => undefined)
      }

      return {
        ...prev,
        [workspaceKey]: [optimistic, ...list].slice(0, 25),
      }
    })
  }, [activeWorkspaceId, workspaceKey])

  const removeFavorite = useCallback((type, id) => {
    setFavoritesByWorkspace((prev) => {
      const list = prev[workspaceKey] || []
      const existing = list.find((entry) => entry.type === type && entry.id === id)
      if (activeWorkspaceId && existing?.favorite_id) {
        workspacesApi.deleteWorkspaceFavorite(activeWorkspaceId, existing.favorite_id).catch(() => undefined)
      }

      return {
        ...prev,
        [workspaceKey]: list.filter((entry) => !(entry.type === type && entry.id === id)),
      }
    })
  }, [activeWorkspaceId, workspaceKey])

  const getWorkspaceBranding = useCallback((workspaceId) => {
    if (!workspaceId) return publicBranding
    return brandingByWorkspace[String(workspaceId)] || null
  }, [brandingByWorkspace, publicBranding])

  const updateWorkspaceBranding = useCallback((workspaceId, patch) => {
    if (!workspaceId) return
    const key = String(workspaceId)
    setBrandingByWorkspace((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        ...patch,
      },
    }))
  }, [])

  const getWorkspaceLogo = useCallback((workspaceId, targetTheme = theme) => {
    const branding = getWorkspaceBranding(workspaceId)
    return getLogoUrl(branding, targetTheme)
  }, [getWorkspaceBranding, theme])

  useEffect(() => {
    let cancelled = false

    async function loadPublicBranding() {
      try {
        const payload = await workspacesApi.getPublicBranding()
        if (!cancelled) setPublicBranding(normalizeBrandingPayload(payload))
      } catch {
        if (!cancelled) setPublicBranding(null)
      }
    }

    loadPublicBranding()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!activeWorkspaceId) return
    let cancelled = false

    async function loadWorkspaceUiState() {
      try {
        const [settings, favoritesRemote] = await Promise.all([
          workspacesApi.getWorkspaceSettings(activeWorkspaceId),
          workspacesApi.getWorkspaceFavorites(activeWorkspaceId),
        ])
        if (cancelled) return

        setBrandingByWorkspace((prev) => ({
          ...prev,
          [String(activeWorkspaceId)]: {
            ...(prev[String(activeWorkspaceId)] || {}),
            name: settings.name,
            logoDataUrl: settings.branding_logo_url || '',
            logoLightDataUrl: settings.branding_logo_light_url || settings.branding_logo_url || '',
            logoDarkDataUrl: settings.branding_logo_dark_url || '',
            iconDataUrl: settings.branding_icon_url || '',
            primaryColor: settings.branding_primary_color || '#0f766e',
            systemName: settings.branding_system_name || '',
            systemVersion: settings.branding_system_version || '',
          },
        }))

        if (settings.theme_preference === 'light' || settings.theme_preference === 'dark') {
          setTheme(settings.theme_preference)
        }

        if (settings.focus_timer_preferences) {
          try {
            const parsed = JSON.parse(settings.focus_timer_preferences)
            setPreferences((prev) => ({
              ...prev,
              focusAlert30Enabled: parsed.alert30 ?? prev.focusAlert30Enabled,
              focusAlert60Enabled: parsed.alert60 ?? prev.focusAlert60Enabled,
              timerAutoStart: parsed.autoStart ?? prev.timerAutoStart,
            }))
          } catch {
            // ignore invalid JSON and keep local preferences
          }
        }

        setFavoritesByWorkspace((prev) => ({
          ...prev,
          [String(activeWorkspaceId)]: favoritesRemote.map((item) => ({
            favorite_id: item.favorite_id,
            type: item.item_type,
            id: item.item_id,
            label: item.label,
            path: item.path || '/',
          })),
        }))
      } catch {
        // keep local state as fallback when remote settings are unavailable
      }
    }

    loadWorkspaceUiState()

    return () => {
      cancelled = true
    }
  }, [activeWorkspaceId])

  useEffect(() => {
    const activeBranding = activeWorkspaceId ? brandingByWorkspace[String(activeWorkspaceId)] : null
    const primaryColor = (activeBranding || publicBranding)?.primaryColor
    if (!primaryColor) return

    document.documentElement.style.setProperty('--color-primary', primaryColor)
  }, [activeWorkspaceId, brandingByWorkspace, publicBranding])

  useEffect(() => {
    const activeBranding = activeWorkspaceId ? brandingByWorkspace[String(activeWorkspaceId)] : null
    const branding = activeBranding || publicBranding
    document.title = getSystemName(branding)

    let favicon = document.querySelector('link[rel="icon"]')
    if (!favicon) {
      favicon = document.createElement('link')
      favicon.setAttribute('rel', 'icon')
      document.head.appendChild(favicon)
    }
    favicon.setAttribute('href', getFaviconUrl(branding))
  }, [activeWorkspaceId, brandingByWorkspace, publicBranding])

  const brand = useMemo(() => {
    const activeBranding = activeWorkspaceId ? brandingByWorkspace[String(activeWorkspaceId)] : null
    const branding = activeBranding || publicBranding
    return {
      systemName: getSystemName(branding),
      logoUrl: getLogoUrl(branding, theme),
      logoLightUrl: getLogoUrl(branding, 'light'),
      logoDarkUrl: getLogoUrl(branding, 'dark'),
      faviconUrl: getFaviconUrl(branding),
      fallbackName: branding?.fallbackName || 'Sistema',
      systemVersion: getSystemVersion(branding),
      raw: branding || null,
    }
  }, [activeWorkspaceId, brandingByWorkspace, publicBranding, theme])

  const useBrandValue = brand

  const value = useMemo(() => ({
    brand: useBrandValue,
    theme,
    toggleTheme,
    setTheme,
    preferences,
    setPreference,
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    getWorkspaceBranding,
    updateWorkspaceBranding,
    getWorkspaceLogo,
  }), [
    useBrandValue,
    theme,
    toggleTheme,
    preferences,
    setPreference,
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    getWorkspaceBranding,
    updateWorkspaceBranding,
    getWorkspaceLogo,
  ])

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

export function useUI() {
  const context = useContext(UIContext)
  if (!context) {
    throw new Error('useUI must be used within UIProvider')
  }
  return context
}

export function useBrand() {
  const context = useContext(UIContext)
  if (!context) {
    throw new Error('useBrand must be used within UIProvider')
  }
  return context.brand
}
