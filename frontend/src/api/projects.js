import api from './client'

export const getProjects = async (workspaceId) => {
  const params = workspaceId ? { workspace_id: workspaceId } : {}
  const response = await api.get('/projects', { params })
  return response.data
}

export const createProject = async (data, workspaceId) => {
  const params = workspaceId ? { workspace_id: workspaceId } : {}
  const response = await api.post('/projects', data, { params })
  return response.data
}

export const getProject = async (projectId) => {
  const response = await api.get(`/projects/${projectId}`)
  return response.data
}

export const updateProject = async (projectId, data) => {
  const response = await api.patch(`/projects/${projectId}`, data)
  return response.data
}

export const deleteProject = async (projectId) => {
  const response = await api.delete(`/projects/${projectId}`)
  return response.data
}

export const getProjectMembers = async (projectId) => {
  const response = await api.get(`/projects/${projectId}/members`)
  return response.data
}

export const addProjectMember = async (projectId, data) => {
  const response = await api.post(`/projects/${projectId}/members`, data)
  return response.data
}

export const removeProjectMember = async (projectId, userId) => {
  const response = await api.delete(`/projects/${projectId}/members/${userId}`)
  return response.data
}