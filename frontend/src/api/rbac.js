import api from './client'

export const getRbacMe = async (workspaceId) => {
  const response = await api.get('/rbac/me', {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const getRbacMatrix = async () => {
  const response = await api.get('/rbac/matrix')
  return response.data
}
