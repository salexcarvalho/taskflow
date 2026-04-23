import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/auth'
import * as workspacesApi from '../api/workspaces'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [workspaces, setWorkspaces] = useState([])
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState(() => {
    const stored = localStorage.getItem('active_workspace_id')
    return stored ? Number(stored) : null
  })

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

  const refreshWorkspaces = useCallback(async () => {
    const list = await workspacesApi.getWorkspaces()
    const normalized = Array.isArray(list) ? list : []
    setWorkspaces(normalized)

    if (normalized.length === 0) {
      setActiveWorkspaceId(null)
      return []
    }

    const currentId = Number(localStorage.getItem('active_workspace_id'))
    const hasCurrent = normalized.some((workspace) => workspace.id === currentId)

    if (hasCurrent) {
      setActiveWorkspaceId(currentId)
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
          await refreshWorkspaces()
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

  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password)
    localStorage.setItem('access_token', data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    setUser(data.user)
    try {
      await refreshWorkspaces()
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
    setActiveWorkspaceIdState(null)
  }, [])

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
