import api from './client'

export const getNotifications = async (workspaceId, params = {}) => {
  const response = await api.get('/notifications', {
    params: { workspace_id: workspaceId, ...params },
  })
  return response.data
}

export const markNotificationRead = async (notificationId, workspaceId) => {
  const response = await api.patch(`/notifications/${notificationId}/read`, null, {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

export const markAllNotificationsRead = async (workspaceId) => {
  const response = await api.post('/notifications/mark-all-read', null, {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

