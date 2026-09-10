import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import * as auditApi from '../api/audit'
import * as rbacApi from '../api/rbac'
import { Card } from '../components/ui'

export default function LogsAuditPage() {
  const { activeWorkspaceId } = useAuth()
  const [filters, setFilters] = useState({
    q: '',
    action: '',
    resourceType: '',
    actorUserId: '',
    fromDate: '',
    toDate: '',
    page: 1,
    limit: 10,
  })

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })
  const canReadAudit = Boolean(rbacMe?.permissions?.audit?.read)

  const { data: meta } = useQuery({
    queryKey: ['audit', 'meta', activeWorkspaceId],
    queryFn: () => auditApi.getAuditLogsMeta(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId && canReadAudit),
  })

  const { data: logs, isLoading } = useQuery({
    queryKey: ['audit', 'logs', activeWorkspaceId, filters],
    queryFn: () => auditApi.getAuditLogs(activeWorkspaceId, {
      q: filters.q || undefined,
      action: filters.action || undefined,
      resource_type: filters.resourceType || undefined,
      actor_user_id: filters.actorUserId ? Number(filters.actorUserId) : undefined,
      from_date: filters.fromDate ? `${filters.fromDate}T00:00:00` : undefined,
      to_date: filters.toDate ? `${filters.toDate}T23:59:59` : undefined,
      page: filters.page,
      limit: filters.limit,
    }),
    enabled: Boolean(activeWorkspaceId && canReadAudit),
  })

  const applyFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value, page: 1 }))
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Área administrativa</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Logs e Auditoria</h1>
        <p className="mt-1 text-slate-500">Trilha interna de ações do workspace.</p>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-heading font-semibold text-slate-900">Eventos auditados</h2>
          <span className="text-xs text-slate-500">Total: {logs?.total || 0}</span>
        </div>

        {!canReadAudit ? (
          <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
            Seu papel atual não possui acesso aos logs de auditoria.
          </p>
        ) : null}

        <div className={`mb-4 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-6 ${canReadAudit ? '' : 'opacity-50'}`}>
          <input className="input" placeholder="Buscar" value={filters.q} onChange={(event) => applyFilter('q', event.target.value)} disabled={!canReadAudit} />
          <select className="input" value={filters.action} onChange={(event) => applyFilter('action', event.target.value)} disabled={!canReadAudit}>
            <option value="">Todas actions</option>
            {(meta?.actions || []).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select className="input" value={filters.resourceType} onChange={(event) => applyFilter('resourceType', event.target.value)} disabled={!canReadAudit}>
            <option value="">Todos recursos</option>
            {(meta?.resource_types || []).map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select className="input" value={filters.actorUserId} onChange={(event) => applyFilter('actorUserId', event.target.value)} disabled={!canReadAudit}>
            <option value="">Todos atores</option>
            {(meta?.actor_user_ids || []).map((item) => <option key={item} value={item}>user #{item}</option>)}
          </select>
          <input type="date" className="input" value={filters.fromDate} onChange={(event) => applyFilter('fromDate', event.target.value)} disabled={!canReadAudit} />
          <input type="date" className="input" value={filters.toDate} onChange={(event) => applyFilter('toDate', event.target.value)} disabled={!canReadAudit} />
        </div>

        {canReadAudit && isLoading ? <p className="text-sm text-slate-500">Carregando auditoria...</p> : null}
        {canReadAudit && !isLoading ? (
          <div className="space-y-2">
            {(logs?.items || []).length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">Nenhum log para os filtros atuais.</p>
            ) : (
              (logs?.items || []).map((log) => (
                <article key={log.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="font-semibold text-slate-900">{log.action}</span>
                    <span className="text-slate-500">/</span>
                    <span className="text-slate-600">{log.resource_type} #{log.resource_id}</span>
                    <span className="text-slate-500">/</span>
                    <span className="text-slate-600">ator #{log.actor_user_id}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{new Date(log.created_at).toLocaleString('pt-BR')}</p>
                </article>
              ))
            )}
          </div>
        ) : null}

        <div className={`mt-4 flex items-center justify-between ${canReadAudit ? '' : 'opacity-50'}`}>
          <span className="text-xs text-slate-500">Página {logs?.page || 1} de {Math.max(logs?.pages || 1, 1)}</span>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, (logs?.page || 1) - 1) }))} disabled={!canReadAudit || !logs || (logs.page || 1) <= 1}>Anterior</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFilters((prev) => ({ ...prev, page: (logs?.page || 1) + 1 }))} disabled={!canReadAudit || !logs || (logs.page || 1) >= (logs.pages || 1)}>Próxima</button>
          </div>
        </div>
      </Card>
    </div>
  )
}
