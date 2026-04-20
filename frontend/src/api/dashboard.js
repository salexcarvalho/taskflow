import api from './client'

export const getDashboard = async (workspaceId) => {
  const response = await api.get('/dashboard', {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}
