import api from './client'

export const getAiHealth = async () => {
  const response = await api.get('/ai/health')
  return response.data
}

export const getAiConfig = async () => {
  const response = await api.get('/ai/config')
  return response.data
}

export const updateAiConfig = async (payload) => {
  const response = await api.put('/ai/config', payload)
  return response.data
}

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

export const generateNextAction = async ({ workspaceId, taskId }) => {
  const response = await api.post('/ai/next-action', null, {
    params: {
      workspace_id: workspaceId,
      task_id: taskId,
    },
  })
  return response.data
}

export const generateTaskBreakdown = async ({ workspaceId, title, objective }) => {
  const response = await api.post('/ai/task-breakdown', null, {
    params: {
      workspace_id: workspaceId,
      title,
      objective,
    },
  })
  return response.data
}

export const refineText = async ({ workspaceId, resourceType, targetField, title, description }) => {
  const response = await api.post('/ai/refine-text', {
    resource_type: resourceType,
    target_field: targetField,
    title,
    description,
  }, {
    params: {
      workspace_id: workspaceId,
    },
  })
  return response.data
}
