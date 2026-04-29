import api from './client'

export const getReportsSummary = async (workspaceId) => {
  const response = await api.get('/reports/summary', {
    params: { workspace_id: workspaceId },
  })
  return response.data
}
