import api from './client'

export const login = async (email, password, otpCode) => {
  const response = await api.post('/auth/login', { email, password, ...(otpCode ? { otp_code: otpCode } : {}) })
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

export const forgotPassword = async (email) => {
  const response = await api.post('/auth/forgot-password', { email })
  return response.data
}

export const resetPassword = async ({ token, newPassword }) => {
  const response = await api.post('/auth/reset-password', {
    token,
    new_password: newPassword,
  })
  return response.data
}

export const setupTwoFactor = async () => {
  const response = await api.post('/auth/2fa/setup')
  return response.data
}

export const confirmTwoFactor = async (otpCode) => {
  const response = await api.post('/auth/2fa/confirm', { otp_code: otpCode })
  return response.data
}

export const disableTwoFactor = async ({ password, otp_code }) => {
  const response = await api.post('/auth/2fa/disable', { password, otp_code })
  return response.data
}
