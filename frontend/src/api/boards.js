import api from './client'

export const getBoards = async () => {
  const response = await api.get('/boards')
  return response.data
}

export const getBoard = async (id) => {
  const response = await api.get(`/boards/${id}`)
  return response.data
}

export const createBoard = async (data) => {
  const response = await api.post('/boards', data)
  return response.data
}

export const updateBoard = async (id, data) => {
  const response = await api.patch(`/boards/${id}`, data)
  return response.data
}

export const deleteBoard = async (id) => {
  const response = await api.delete(`/boards/${id}`)
  return response.data
}

export const addColumn = async (boardId, data) => {
  const response = await api.post(`/boards/${boardId}/columns`, data)
  return response.data
}

export const updateColumn = async (boardId, columnId, data) => {
  const response = await api.patch(`/boards/${boardId}/columns/${columnId}`, data)
  return response.data
}

export const deleteColumn = async (boardId, columnId) => {
  const response = await api.delete(`/boards/${boardId}/columns/${columnId}`)
  return response.data
}