import api from './client'

export async function fetchProfile() {
  const response = await api.get('/auth/me')
  return response.data
}

export async function updateProfile(data) {
  const response = await api.patch('/auth/me', data)
  return response.data
}

export async function changePassword(data) {
  const response = await api.post('/auth/change-password', data)
  return response.data
}