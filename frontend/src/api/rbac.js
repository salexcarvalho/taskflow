import api from './client'

export const getRbacMe = async (workspaceId) => {
  const response = await api.get('/rbac/me', {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const getRbacMatrix = async (workspaceId) => {
  const response = await api.get('/rbac/matrix', {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const updateRbacMatrix = async (workspaceId, { role, resource, action, allowed }) => {
  const response = await api.patch('/rbac/matrix', { role, resource, action, allowed }, {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const createRbacRole = async (workspaceId, { name }) => {
  const response = await api.post('/rbac/roles', { name }, {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const renameRbacRole = async (workspaceId, roleId, { name }) => {
  const response = await api.patch(`/rbac/roles/${roleId}`, { name }, {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}
