import api from './client'

export const getPlans = async () => {
  const response = await api.get('/plans')
  return response.data
}

export const createPlan = async (data) => {
  const response = await api.post('/plans', data)
  return response.data
}

export const deletePlan = async (id) => {
  const response = await api.delete(`/plans/${id}`)
  return response.data
}
