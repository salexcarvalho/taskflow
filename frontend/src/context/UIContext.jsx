import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import * as workspacesApi from '../api/workspaces'

const UIContext = createContext(null)

const THEME_KEY = 'taskflow_theme'
const PREFERENCES_KEY = 'taskflow_preferences'
const FAVORITES_KEY = 'taskflow_favorites'
const BRANDING_KEY = 'taskflow_branding'

const defaultPreferences = {
  notificationsEnabled: true,
  focusAlert30Enabled: true,
  focusAlert60Enabled: true,
  timerAutoStart: false,
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function UIProvider({ children }) {
  const { activeWorkspaceId } = useAuth()
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark' || stored === 'light') return stored
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  const [preferences, setPreferences] = useState(() => ({
    ...defaultPreferences,
    ...readJsonStorage(PREFERENCES_KEY, {}),
  }))

  const [favoritesByWorkspace, setFavoritesByWorkspace] = useState(() => readJsonStorage(FAVORITES_KEY, {}))
  const [brandingByWorkspace, setBrandingByWorkspace] = useState(() => readJsonStorage(BRANDING_KEY, {}))

  const workspaceKey = activeWorkspaceId ? String(activeWorkspaceId) : 'global'
  const favorites = favoritesByWorkspace[workspaceKey] || []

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
    if (!workspaceId) return null
    return brandingByWorkspace[String(workspaceId)] || null
  }, [brandingByWorkspace])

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
    if (!branding) return ''
    if (targetTheme === 'dark') {
      return branding.logoDarkDataUrl || branding.logoLightDataUrl || branding.logoDataUrl || ''
    }
    return branding.logoLightDataUrl || branding.logoDarkDataUrl || branding.logoDataUrl || ''
  }, [getWorkspaceBranding, theme])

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
    const primaryColor = activeBranding?.primaryColor
    if (!primaryColor) return

    document.documentElement.style.setProperty('--color-primary', primaryColor)
  }, [activeWorkspaceId, brandingByWorkspace])

  const value = useMemo(() => ({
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
