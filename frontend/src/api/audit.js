import api from './client'

export const getAuditLogs = async (workspaceId, params = {}) => {
  const response = await api.get('/audit/logs', {
    params: { workspace_id: workspaceId, ...params },
  })
  return response.data
}

export const getAuditLogsMeta = async (workspaceId) => {
  const response = await api.get('/audit/logs/meta', {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

