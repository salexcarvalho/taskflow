import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

const TENANT_AWARE_PREFIXES = ['/boards', '/tasks', '/plans', '/dashboard', '/reports', '/focus', '/ai', '/billing', '/audit', '/rbac', '/notifications', '/projects', '/clients', '/test-modules', '/test-runs']

const NO_WORKSPACE_ENDPOINTS = ['/auth/me', '/auth/change-password', '/auth/register']

function shouldAttachWorkspace(url = '') {
  if (NO_WORKSPACE_ENDPOINTS.some((endpoint) => url.includes(endpoint))) {
    return false
  }
  return TENANT_AWARE_PREFIXES.some((prefix) => url.startsWith(prefix))
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  const workspaceId = localStorage.getItem('active_workspace_id')
  if (workspaceId && shouldAttachWorkspace(config.url || '')) {
    config.params = config.params || {}
    if (config.params.workspace_id == null) {
      config.params.workspace_id = Number(workspaceId)
    }
  }
  return config
})

let refreshPromise = null

function performRefresh() {
  if (!refreshPromise) {
    const refreshToken = localStorage.getItem('refresh_token')
    refreshPromise = axios
      .post(`${api.defaults.baseURL}/auth/refresh`, { refresh_token: refreshToken })
      .then((response) => {
        const { access_token, refresh_token } = response.data
        localStorage.setItem('access_token', access_token)
        localStorage.setItem('refresh_token', refresh_token)
        return access_token
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      const refreshToken = localStorage.getItem('refresh_token')
      if (refreshToken) {
        try {
          const accessToken = await performRefresh()
          originalRequest.headers.Authorization = `Bearer ${accessToken}`
          return api(originalRequest)
        } catch (refreshError) {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api
