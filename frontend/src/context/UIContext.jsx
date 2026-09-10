import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import * as workspacesApi from '../api/workspaces'
import { DEFAULT_SYSTEM_NAME, getFaviconUrl, getLogoUrl, getSystemName, getSystemVersion, normalizeBrandingPayload } from '../lib/branding'
import { applyPrimaryThemeTokens } from '../lib/themeColors'
import {
  BRANDING_KEY,
  FAVORITES_KEY,
  PREFERENCES_KEY,
  THEME_KEY,
  buildWorkspaceBranding,
  defaultPreferences,
  getActiveBranding,
  getWorkspaceKey,
  mapRemoteFavorites,
  mergeFocusPreferences,
  readJsonStorage,
  readStoredTheme,
} from './ui/uiState'

const UIContext = createContext(null)

export function UIProvider({ children }) {
  const { activeWorkspaceId } = useAuth()
  const [theme, setTheme] = useState(readStoredTheme)

  const [preferences, setPreferences] = useState(() => ({
    ...defaultPreferences,
    ...readJsonStorage(PREFERENCES_KEY, {}),
  }))

  const [favoritesByWorkspace, setFavoritesByWorkspace] = useState(() => readJsonStorage(FAVORITES_KEY, {}))
  const [brandingByWorkspace, setBrandingByWorkspace] = useState(() => readJsonStorage(BRANDING_KEY, {}))
  const [publicBranding, setPublicBranding] = useState(null)

  const workspaceKey = getWorkspaceKey(activeWorkspaceId)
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
            ...buildWorkspaceBranding(settings),
          },
        }))

        if (settings.theme_preference === 'light' || settings.theme_preference === 'dark') {
          setTheme(settings.theme_preference)
        }

        if (settings.focus_timer_preferences) {
          setPreferences((prev) => mergeFocusPreferences(prev, settings.focus_timer_preferences))
        }

        setFavoritesByWorkspace((prev) => ({
          ...prev,
          [String(activeWorkspaceId)]: mapRemoteFavorites(favoritesRemote),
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
    const branding = getActiveBranding(activeWorkspaceId, brandingByWorkspace, publicBranding)

    applyPrimaryThemeTokens({
      primaryColor: branding?.primaryColor,
      gradientStart: branding?.primaryGradientStart,
      gradientEnd: branding?.primaryGradientEnd,
      theme,
    })
  }, [activeWorkspaceId, brandingByWorkspace, publicBranding, theme])

  useEffect(() => {
    const branding = getActiveBranding(activeWorkspaceId, brandingByWorkspace, publicBranding)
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
    const branding = getActiveBranding(activeWorkspaceId, brandingByWorkspace, publicBranding)
    return {
      systemName: getSystemName(branding),
      logoUrl: getLogoUrl(branding, theme),
      logoLightUrl: getLogoUrl(branding, 'light'),
      logoDarkUrl: getLogoUrl(branding, 'dark'),
      faviconUrl: getFaviconUrl(branding),
      primaryColor: branding?.primaryColor || null,
      primaryGradientStart: branding?.primaryGradientStart || null,
      primaryGradientEnd: branding?.primaryGradientEnd || null,
      fallbackName: branding?.fallbackName || DEFAULT_SYSTEM_NAME,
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
