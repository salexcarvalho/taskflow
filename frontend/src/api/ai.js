import api from './client'

export const getTodayPriorities = async (workspaceId, userId) => {
  const response = await api.get('/ai/priorities/today', {
    params: {
      workspace_id: workspaceId,
      ...(userId ? { user_id: userId } : {}),
    },
  })
  return response.data
}

export const getStuckTasks = async (workspaceId, daysWithoutUpdate = 7) => {
  const response = await api.get('/ai/tasks/stuck', {
    params: {
      workspace_id: workspaceId,
      days_without_update: daysWithoutUpdate,
    },
  })
  return response.data
}

export const getAiBudget = async (workspaceId) => {
  const response = await api.get('/ai/budget', {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

export const getAiUsage = async (workspaceId, params = {}) => {
  const response = await api.get('/ai/usage', {
    params: { workspace_id: workspaceId, ...params },
  })
  return response.data
}
