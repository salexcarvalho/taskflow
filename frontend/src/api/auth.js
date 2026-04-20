import api from './client'

export const login = async (email, password) => {
  const response = await api.post('/auth/login', { email, password })
  return response.data
}

export const refresh = async (refreshToken) => {
  const response = await api.post('/auth/refresh', { refresh_token: refreshToken })
  return response.data
}

export const logout = async () => {
  const refreshToken = localStorage.getItem('refresh_token')
  if (!refreshToken) return
  await api.post('/auth/logout', { refresh_token: refreshToken })
}

export const getMe = async () => {
  const response = await api.get('/auth/me')
  return response.data
}
