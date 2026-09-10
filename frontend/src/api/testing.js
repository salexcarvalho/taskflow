import api from './client'

export const getTestModules = async (params = {}) => {
  const response = await api.get('/test-modules', { params })
  return response.data
}

export const getModuleScenarios = async (moduleKey, params = {}) => {
  const response = await api.get(`/test-modules/${encodeURIComponent(moduleKey)}/tasks`, { params })
  return response.data
}

export const getTestProgress = async (params = {}) => {
  const response = await api.get('/test-runs', { params })
  return response.data
}

export const updateTestResult = async (taskId, result, autoMove = true) => {
  const response = await api.patch(`/tasks/${taskId}/test-result`, {
    result,
    auto_move: autoMove,
  })
  return response.data
}

export const downloadCoverageReport = async (params = {}) => {
  const response = await api.get('/test-runs/report.pdf', {
    params,
    responseType: 'blob',
  })
  return response.data
}

export const runTestImport = async (payload) => {
  const response = await api.post('/test-runs/import', payload)
  return response.data
}
