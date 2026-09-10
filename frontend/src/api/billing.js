import api from './client'

export const getSubscription = async (workspaceId) => {
  const response = await api.get('/billing/subscription', {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

export const createCheckoutSession = async ({ workspace_id, plan_code, success_url, cancel_url }) => {
  const response = await api.post('/billing/checkout/session', {
    workspace_id,
    plan_code,
    success_url,
    cancel_url,
  })
  return response.data
}

export const createPortalSession = async ({ workspace_id, return_url }) => {
  const response = await api.post('/billing/portal/session', {
    workspace_id,
    return_url,
  })
  return response.data
}

export const syncSubscription = async (workspaceId) => {
  const response = await api.post('/billing/subscription/sync', null, {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

export const getSubscribers = async ({ page = 1, limit = 20 } = {}) => {
  const response = await api.get('/billing/subscribers', { params: { page, limit } })
  return response.data
}

export const getDisputes = async ({ page = 1, limit = 20 } = {}) => {
  const response = await api.get('/billing/disputes', { params: { page, limit } })
  return response.data
}

export const getInvoices = async (workspaceId) => {
  const response = await api.get('/billing/invoices', {
    params: { workspace_id: workspaceId },
  })
  return response.data
}

export const getPlans = async () => {
  const response = await api.get('/billing/plans')
  return response.data
}

export const getAdminPlans = async () => {
  const response = await api.get('/billing/plans/catalog')
  return response.data
}

export const updatePlan = async (planCode, payload) => {
  const response = await api.put(`/billing/plans/catalog/${planCode}`, payload)
  return response.data
}

