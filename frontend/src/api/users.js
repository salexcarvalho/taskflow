import api from './client'

export const getUsers = async ({ search, role, status } = {}) => {
  const response = await api.get('/users', {
    params: { search: search || undefined, role: role || undefined, status: status || undefined },
  })
  return response.data
}

export const getUserById = async (id) => {
  const response = await api.get(`/users/${id}`)
  return response.data
}

export const updateUser = async (id, payload) => {
  const response = await api.patch(`/users/${id}`, payload)
  return response.data
}

export const deactivateUser = async (id) => {
  const response = await api.patch(`/users/${id}`, { status: 'inactive' })
  return response.data
}
