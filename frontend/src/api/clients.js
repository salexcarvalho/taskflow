import api from './client'

export const getClients = async (workspaceId) => {
  const response = await api.get('/clients', {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const createClient = async (workspaceId, payload) => {
  const response = await api.post('/clients', payload, {
    params: workspaceId ? { workspace_id: workspaceId } : undefined,
  })
  return response.data
}

export const updateClient = async (clientId, payload) => {
  const response = await api.patch(`/clients/${clientId}`, payload)
  return response.data
}

export const deleteClient = async (clientId) => {
  const response = await api.delete(`/clients/${clientId}`)
  return response.data
}
