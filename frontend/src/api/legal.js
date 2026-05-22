import api from './client'

export const getPublishedDocuments = async () => {
  const res = await api.get('/legal/documents')
  return res.data
}

export const getPublishedDocument = async (documentKey) => {
  const res = await api.get(`/legal/documents/${documentKey}`)
  return res.data
}

export const getAcceptanceStatus = async () => {
  const res = await api.get('/legal/acceptance-status')
  return res.data
}

export const acceptDocument = async ({ legal_document_id, ip_address, user_agent }) => {
  const res = await api.post('/legal/accept', {
    legal_document_id,
    ip_address: ip_address ?? null,
    user_agent: user_agent ?? navigator.userAgent,
  })
  return res.data
}

// ── Admin ──────────────────────────────────────────────────────────────────

export const adminListDocuments = async ({ document_key, status } = {}) => {
  const params = {}
  if (document_key) params.document_key = document_key
  if (status) params.status = status
  const res = await api.get('/legal/admin/documents', { params })
  return res.data
}

export const adminGetDocument = async (docId) => {
  const res = await api.get(`/legal/admin/documents/${docId}`)
  return res.data
}

export const adminCreateDocument = async (payload) => {
  const res = await api.post('/legal/admin/documents', payload)
  return res.data
}

export const adminUpdateDocument = async (docId, payload) => {
  const res = await api.put(`/legal/admin/documents/${docId}`, payload)
  return res.data
}

export const adminPublishDocument = async (docId) => {
  const res = await api.post(`/legal/admin/documents/${docId}/publish`)
  return res.data
}

export const adminArchiveDocument = async (docId) => {
  const res = await api.post(`/legal/admin/documents/${docId}/archive`)
  return res.data
}
