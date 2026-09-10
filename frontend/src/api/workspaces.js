import api from './client'

export const getWorkspaces = async () => {
  const response = await api.get('/workspaces')
  return response.data
}

export const getWorkspace = async (workspaceId) => {
  const response = await api.get(`/workspaces/${workspaceId}`)
  return response.data
}

export const getPublicBranding = async () => {
  const response = await api.get('/workspaces/public/brand')
  return response.data
}

export const updateWorkspace = async (workspaceId, payload) => {
  const response = await api.patch(`/workspaces/${workspaceId}`, payload)
  return response.data
}

export const getWorkspaceMembers = async (workspaceId) => {
  const response = await api.get(`/workspaces/${workspaceId}/members`)
  return response.data
}

export const updateWorkspaceMember = async (workspaceId, userId, payload) => {
  const response = await api.patch(`/workspaces/${workspaceId}/members/${userId}`, payload)
  return response.data
}

export const removeWorkspaceMember = async (workspaceId, userId) => {
  const response = await api.delete(`/workspaces/${workspaceId}/members/${userId}`)
  return response.data
}

export const getWorkspaceInvites = async (workspaceId) => {
  const response = await api.get(`/workspaces/${workspaceId}/invites`)
  return response.data
}

export const createWorkspaceInvite = async (workspaceId, payload) => {
  const response = await api.post(`/workspaces/${workspaceId}/invites`, payload)
  return response.data
}

export const cancelWorkspaceInvite = async (workspaceId, inviteId) => {
  const response = await api.delete(`/workspaces/${workspaceId}/invites/${inviteId}`)
  return response.data
}

export const transferWorkspaceOwnership = async (workspaceId, payload) => {
  const response = await api.post(`/workspaces/${workspaceId}/ownership/transfer`, payload)
  return response.data
}

export const getWorkspaceSettings = async (workspaceId) => {
  const response = await api.get(`/workspaces/${workspaceId}/settings`)
  return response.data
}

export const updateWorkspaceSettings = async (workspaceId, payload) => {
  const response = await api.patch(`/workspaces/${workspaceId}/settings`, payload)
  return response.data
}

export const getWorkspaceFavorites = async (workspaceId) => {
  const response = await api.get(`/workspaces/${workspaceId}/favorites`)
  return response.data
}

export const createWorkspaceFavorite = async (workspaceId, payload) => {
  const response = await api.post(`/workspaces/${workspaceId}/favorites`, payload)
  return response.data
}

export const deleteWorkspaceFavorite = async (workspaceId, favoriteId) => {
  const response = await api.delete(`/workspaces/${workspaceId}/favorites/${favoriteId}`)
  return response.data
}
