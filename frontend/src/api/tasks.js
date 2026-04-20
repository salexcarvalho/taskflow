import api from './client'

export const getTasks = async (params = {}) => {
  const response = await api.get('/tasks', { params })
  return response.data
}

export const getTask = async (id) => {
  const response = await api.get(`/tasks/${id}`)
  return response.data
}

export const createTask = async (data) => {
  const response = await api.post('/tasks', data)
  return response.data
}

export const updateTask = async (id, data) => {
  const response = await api.patch(`/tasks/${id}`, data)
  return response.data
}

export const moveTask = async (id, data) => {
  const response = await api.patch(`/tasks/${id}/move`, data)
  return response.data
}

export const deleteTask = async (id) => {
  const response = await api.delete(`/tasks/${id}`)
  return response.data
}

export const getTaskHistory = async (id) => {
  const response = await api.get(`/tasks/${id}/history`)
  return response.data
}