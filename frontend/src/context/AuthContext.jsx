import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/auth'
import * as workspacesApi from '../api/workspaces'
import * as rbacApi from '../api/rbac'
import { parseSecurityPreferences } from '../lib/securityPreferences'

const AuthContext = createContext(null)

function getSeedOnboardingStorageKey(userId) {
  return `seed_onboarding_seen:${userId}`
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [workspaces, setWorkspaces] = useState([])
  const [seedOnboardingSeen, setSeedOnboardingSeen] = useState(false)
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState(() => {
    const stored = localStorage.getItem('active_workspace_id')
    return stored ? Number(stored) : null
  })
  const [rbacMe, setRbacMe] = useState(null)

  const bootstrap = user?.bootstrap || null

  const setActiveWorkspaceId = useCallback((workspaceId) => {
    if (workspaceId == null) {
      localStorage.removeItem('active_workspace_id')
      setActiveWorkspaceIdState(null)
      return
    }

    const normalized = Number(workspaceId)
    localStorage.setItem('active_workspace_id', String(normalized))
    setActiveWorkspaceIdState(normalized)
  }, [])

  const completeBootstrapOnboarding = useCallback(() => {
    if (!user?.id) return
    localStorage.setItem(getSeedOnboardingStorageKey(user.id), '1')
    setSeedOnboardingSeen(true)
  }, [user?.id])

  const refreshWorkspaces = useCallback(async (preferredWorkspaceId = null) => {
    const list = await workspacesApi.getWorkspaces()
    const normalized = Array.isArray(list) ? list : []
    setWorkspaces(normalized)

    if (normalized.length === 0) {
      setActiveWorkspaceId(null)
      return []
    }

    const currentId = Number(localStorage.getItem('active_workspace_id'))
    const preferredId = Number(preferredWorkspaceId)
    const hasPreferred = Number.isFinite(preferredId) && normalized.some((workspace) => workspace.id === preferredId)
    const hasCurrent = normalized.some((workspace) => workspace.id === currentId)

    if (hasCurrent) {
      setActiveWorkspaceId(currentId)
    } else if (hasPreferred) {
      setActiveWorkspaceId(preferredId)
    } else {
      setActiveWorkspaceId(normalized[0].id)
    }

    return normalized
  }, [setActiveWorkspaceId])

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token) {
      setLoading(false)
      return
    }

    authApi.getMe()
      .then(async (me) => {
        setUser(me)
        try {
          await refreshWorkspaces(me?.bootstrap?.default_workspace_id)
        } catch {
          // workspace fetch failure should not log user out
        }
      })
      .catch(() => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        localStorage.removeItem('active_workspace_id')
        setUser(null)
        setWorkspaces([])
        setActiveWorkspaceIdState(null)
      })
      .finally(() => setLoading(false))
  }, [refreshWorkspaces])

  useEffect(() => {
    if (!user?.id || !bootstrap?.should_complete_onboarding) {
      setSeedOnboardingSeen(false)
      return
    }

    setSeedOnboardingSeen(localStorage.getItem(getSeedOnboardingStorageKey(user.id)) === '1')
  }, [bootstrap?.should_complete_onboarding, user?.id])

  const login = useCallback(async (email, password, otpCode) => {
    const data = await authApi.login(email, password, otpCode)
    if (data.requires_2fa) {
      return data
    }
    localStorage.setItem('access_token', data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    setUser(data.user)
    try {
      await refreshWorkspaces(data?.user?.bootstrap?.default_workspace_id)
    } catch {
      // workspace fetch failure should not block login
    }
    return data
  }, [refreshWorkspaces])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // noop
    }

    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('active_workspace_id')
    setUser(null)
    setWorkspaces([])
    setSeedOnboardingSeen(false)
    setActiveWorkspaceIdState(null)
  }, [])

  useEffect(() => {
    if (!user || !activeWorkspaceId) {
      setRbacMe(null)
      return undefined
    }
    let cancelled = false
    rbacApi.getRbacMe(activeWorkspaceId)
      .then((data) => {
        if (!cancelled) setRbacMe(data)
      })
      .catch(() => {
        if (!cancelled) setRbacMe(null)
      })
    return () => {
      cancelled = true
    }
  }, [user, activeWorkspaceId])

  const platformRole = rbacMe?.platform_role || null
  const membershipRole = rbacMe?.membership?.role || null
  const effectiveRole = membershipRole === 'owner' ? 'admin' : membershipRole

  const can = useCallback((resource, action) => {
    if (platformRole === 'super_admin') return true
    return Boolean(rbacMe?.permissions?.[resource]?.[action])
  }, [platformRole, rbacMe])

  const requiresBootstrapOnboarding = Boolean(bootstrap?.should_complete_onboarding) && !seedOnboardingSeen

  useEffect(() => {
    if (!user || !activeWorkspaceId) return undefined
    let cancelled = false
    let lastActivity = Date.now()
    let intervalId = null
    const updateActivity = () => {
      lastActivity = Date.now()
    }

    async function startTimeoutWatcher() {
      try {
        const settings = await workspacesApi.getWorkspaceSettings(activeWorkspaceId)
        if (cancelled) return
        const prefs = parseSecurityPreferences(settings?.security_preferences)
        const timeoutMs = Math.max(1, Number(prefs.session_timeout_minutes || 60)) * 60 * 1000
        ;['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach((eventName) => {
          window.addEventListener(eventName, updateActivity, { passive: true })
        })
        intervalId = window.setInterval(() => {
          if (Date.now() - lastActivity >= timeoutMs) {
            logout()
          }
        }, 30000)
      } catch {
        // Keep the authenticated session when settings cannot be loaded.
      }
    }

    startTimeoutWatcher()
    return () => {
      cancelled = true
      if (intervalId) window.clearInterval(intervalId)
      ;['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach((eventName) => {
        window.removeEventListener(eventName, updateActivity)
      })
    }
  }, [activeWorkspaceId, logout, user])

  const value = useMemo(() => ({
    user,
    setUser,
    login,
    logout,
    loading,
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    refreshWorkspaces,
    bootstrap,
    requiresBootstrapOnboarding,
    completeBootstrapOnboarding,
    rbacMe,
    platformRole,
    role: effectiveRole,
    can,
  }), [
    user,
    setUser,
    login,
    logout,
    loading,
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    refreshWorkspaces,
    bootstrap,
    requiresBootstrapOnboarding,
    completeBootstrapOnboarding,
    rbacMe,
    platformRole,
    effectiveRole,
    can,
  ])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
