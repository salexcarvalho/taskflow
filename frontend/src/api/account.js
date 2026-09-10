import api from './client'

export async function fetchProfile() {
  const response = await api.get('/auth/me')
  return response.data
}

export async function updateProfile(data) {
  const response = await api.patch('/auth/me', data)
  return response.data
}

export async function uploadAvatar(file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await api.post('/auth/me/avatar', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return response.data
}

export async function removeAvatar() {
  const response = await api.delete('/auth/me/avatar')
  return response.data
}

export async function changePassword(data) {
  const response = await api.post('/auth/change-password', data)
  return response.data
}