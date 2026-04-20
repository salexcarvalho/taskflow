import api from './client'

export const getActiveFocusSession = async () => {
  const response = await api.get('/focus/sessions/active')
  return response.data
}

export const getFocusSessions = async (params = {}) => {
  const response = await api.get('/focus/sessions', { params })
  return response.data
}

export const startFocusSession = async (taskId) => {
  const response = await api.post('/focus/sessions', { task_id: taskId })
  return response.data
}

export const pauseFocusSession = async (sessionId) => {
  const response = await api.post(`/focus/sessions/${sessionId}/pause`)
  return response.data
}

export const resumeFocusSession = async (sessionId) => {
  const response = await api.post(`/focus/sessions/${sessionId}/resume`)
  return response.data
}

export const finishFocusSession = async (sessionId) => {
  const response = await api.post(`/focus/sessions/${sessionId}/finish`)
  return response.data
}

export const cancelFocusSession = async (sessionId) => {
  const response = await api.post(`/focus/sessions/${sessionId}/cancel`)
  return response.data
}
