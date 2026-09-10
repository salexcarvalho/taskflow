import { useState, useEffect } from 'react'
import { Card } from '../components/ui'
import {
  adminListDocuments,
  adminGetDocument,
  adminCreateDocument,
  adminUpdateDocument,
  adminPublishDocument,
  adminArchiveDocument,
} from '../api/legal'

const DOCUMENT_KEYS = [
  { value: 'terms_of_use', label: 'Termos de Uso' },
  { value: 'privacy_policy', label: 'Política de Privacidade' },
]

const STATUS_LABELS = {
  draft: 'Rascunho',
  published: 'Publicado',
  archived: 'Arquivado',
}

const STATUS_COLORS = {
  draft: 'bg-amber-100 text-amber-800',
  published: 'bg-green-100 text-green-800',
  archived: 'bg-slate-100 text-slate-600',
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] ?? 'bg-slate-100 text-slate-600'}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

function DocumentForm({ initial, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    document_key: initial?.document_key ?? 'terms_of_use',
    title: initial?.title ?? '',
    version: initial?.version ?? '',
    content: initial?.content ?? '',
  })

  function handleChange(field) {
    return (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    onSave(form)
  }

  const isEdit = Boolean(initial)

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!isEdit && (
        <div>
          <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
            Tipo de documento
          </label>
          <select
            value={form.document_key}
            onChange={handleChange('document_key')}
            className="input w-full"
            required
          >
            {DOCUMENT_KEYS.map((k) => (
              <option key={k.value} value={k.value}>{k.label}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
          Título
        </label>
        <input
          type="text"
          value={form.title}
          onChange={handleChange('title')}
          className="input w-full"
          placeholder="Ex: Termos de Uso — Versão 2.0"
          required
          minLength={3}
          maxLength={255}
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
          Versão
        </label>
        <input
          type="text"
          value={form.version}
          onChange={handleChange('version')}
          className="input w-full"
          placeholder="Ex: 2.0"
          required
          maxLength={50}
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
          Conteúdo
        </label>
        <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
          ⚠️ O conteúdo gerado automaticamente é um modelo técnico. Revise com sua equipe jurídica antes de publicar.
        </p>
        <textarea
          value={form.content}
          onChange={handleChange('content')}
          className="input w-full font-mono text-xs"
          rows={18}
          placeholder="Conteúdo do documento em texto simples ou Markdown..."
          required
          minLength={10}
        />
      </div>

      <div className="flex gap-3 justify-end pt-2">
        <button type="button" onClick={onCancel} className="btn btn-ghost" disabled={saving}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Salvando...' : isEdit ? 'Salvar rascunho' : 'Criar rascunho'}
        </button>
      </div>
    </form>
  )
}

export default function AdminLegalPage() {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('list') // 'list' | 'create' | 'edit'
  const [editDoc, setEditDoc] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState(null)
  const [successMsg, setSuccessMsg] = useState(null)

  function showSuccess(msg) {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 3000)
  }

  async function loadDocuments() {
    setLoading(true)
    setActionError(null)
    try {
      const data = await adminListDocuments()
      setDocuments(data.items ?? [])
    } catch {
      setActionError('Erro ao carregar documentos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDocuments()
  }, [])

  async function handleCreate(form) {
    setSaving(true)
    setActionError(null)
    try {
      await adminCreateDocument(form)
      showSuccess('Rascunho criado com sucesso.')
      setView('list')
      await loadDocuments()
    } catch (err) {
      setActionError(err?.response?.data?.detail ?? 'Erro ao criar documento.')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate(form) {
    if (!editDoc) return
    setSaving(true)
    setActionError(null)
    try {
      await adminUpdateDocument(editDoc.id, {
        title: form.title,
        content: form.content,
        version: form.version,
      })
      showSuccess('Rascunho atualizado com sucesso.')
      setView('list')
      setEditDoc(null)
      await loadDocuments()
    } catch (err) {
      setActionError(err?.response?.data?.detail ?? 'Erro ao atualizar documento.')
    } finally {
      setSaving(false)
    }
  }

  async function openEdit(doc) {
    setActionError(null)
    try {
      const full = await adminGetDocument(doc.id)
      setEditDoc(full)
      setView('edit')
    } catch {
      setActionError('Erro ao carregar documento para edição.')
    }
  }

  async function handlePublish(doc) {
    if (!window.confirm(`Publicar "${doc.title}" (v${doc.version})? A versão publicada atual será arquivada.`)) return
    setActionError(null)
    try {
      await adminPublishDocument(doc.id)
      showSuccess('Documento publicado com sucesso.')
      await loadDocuments()
    } catch (err) {
      setActionError(err?.response?.data?.detail ?? 'Erro ao publicar documento.')
    }
  }

  async function handleArchive(doc) {
    if (!window.confirm(`Arquivar "${doc.title}" (v${doc.version})?`)) return
    setActionError(null)
    try {
      await adminArchiveDocument(doc.id)
      showSuccess('Documento arquivado.')
      await loadDocuments()
    } catch (err) {
      setActionError(err?.response?.data?.detail ?? 'Erro ao arquivar documento.')
    }
  }

  return (
    <div className="space-y-6">
      <Card className="page-hero page-hero-tight relative overflow-hidden border-transparent bg-gradient-to-r from-[color:var(--color-primary-dark)] to-[color:var(--color-primary)] text-white">
        <div className="hero-decoration pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="relative max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">Administração</p>
          <h1 className="text-2xl font-heading font-bold text-white">Documentos Legais</h1>
          <p className="text-sm text-cyan-50/90">
            Gerencie versões dos Termos de Uso e Política de Privacidade exibidos publicamente.
          </p>
        </div>
      </Card>

      {successMsg && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800" role="status">
          {successMsg}
        </div>
      )}

      {actionError && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800" role="alert">
          {actionError}
        </div>
      )}

      {/* Aviso jurídico */}
      <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
        <strong>⚠️ Aviso legal:</strong> Os textos exibidos nesta página são modelos técnicos para fins de desenvolvimento.
        Antes de publicar qualquer versão em produção, o conteúdo deve ser revisado e aprovado por
        assessoria jurídica especializada em conformidade com a LGPD (Lei 13.709/2018).
      </div>

      {(view === 'create' || view === 'edit') ? (
        <Card>
          <h2 className="text-lg font-heading font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>
            {view === 'edit' ? 'Editar rascunho' : 'Novo documento legal'}
          </h2>
          <DocumentForm
            initial={view === 'edit' ? editDoc : null}
            onSave={view === 'edit' ? handleUpdate : handleCreate}
            onCancel={() => { setView('list'); setEditDoc(null); setActionError(null) }}
            saving={saving}
          />
        </Card>
      ) : (
        <Card>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-heading font-semibold" style={{ color: 'var(--text-primary)' }}>
              Versões
            </h2>
            <button
              type="button"
              className="btn btn-primary text-sm"
              onClick={() => { setView('create'); setActionError(null) }}
            >
              + Nova versão
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-10" aria-live="polite">
              <output
                className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600"
                aria-label="Carregando"
              />
            </div>
          ) : documents.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: 'var(--text-muted)' }}>
              Nenhum documento cadastrado. Clique em <strong>+ Nova versão</strong> para começar.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                    <th className="pb-2 pr-4 font-medium">Tipo</th>
                    <th className="pb-2 pr-4 font-medium">Título</th>
                    <th className="pb-2 pr-4 font-medium">Versão</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 pr-4 font-medium">Publicado em</th>
                    <th className="pb-2 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr
                      key={doc.id}
                      className="border-b last:border-0"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <td className="py-3 pr-4" style={{ color: 'var(--text-secondary)' }}>
                        {DOCUMENT_KEYS.find((k) => k.value === doc.document_key)?.label ?? doc.document_key}
                      </td>
                      <td className="py-3 pr-4 max-w-xs truncate" style={{ color: 'var(--text-primary)' }}>
                        {doc.title}
                      </td>
                      <td className="py-3 pr-4" style={{ color: 'var(--text-secondary)' }}>
                        {doc.version}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="py-3 pr-4" style={{ color: 'var(--text-muted)' }}>
                        {doc.published_at
                          ? new Date(doc.published_at).toLocaleDateString('pt-BR')
                          : '—'}
                      </td>
                      <td className="py-3">
                        <div className="flex gap-2 flex-wrap">
                          {doc.status === 'draft' && (
                            <>
                              <button
                                type="button"
                                className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                                onClick={() => openEdit(doc)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="text-xs text-green-700 hover:text-green-900 font-medium"
                                onClick={() => handlePublish(doc)}
                              >
                                Publicar
                              </button>
                            </>
                          )}
                          {doc.status === 'published' && (
                            <button
                              type="button"
                              className="text-xs text-slate-500 hover:text-slate-700 font-medium"
                              onClick={() => handleArchive(doc)}
                            >
                              Arquivar
                            </button>
                          )}
                          {doc.status === 'archived' && (
                            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
