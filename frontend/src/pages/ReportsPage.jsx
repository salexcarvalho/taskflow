import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import * as dashboardApi from '../api/dashboard'
import * as tasksApi from '../api/tasks'
import * as focusApi from '../api/focus'
import * as aiApi from '../api/ai'
import * as auditApi from '../api/audit'
import * as rbacApi from '../api/rbac'
import { Card, StatCard } from '../components/ui'

const dayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })

function toDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function buildWeeklyFocusSeries(sessions = []) {
  const now = new Date()
  const days = Array.from({ length: 7 }).map((_, offset) => {
    const date = new Date(now)
    date.setDate(now.getDate() - (6 - offset))
    return { key: toDateKey(date), label: dayFormatter.format(date), seconds: 0 }
  })

  const byKey = new Map(days.map((item) => [item.key, item]))

  sessions.forEach((session) => {
    if (!session.ended_at || session.status !== 'completed') return
    const ended = new Date(session.ended_at)
    const key = toDateKey(ended)
    const target = byKey.get(key)
    if (!target) return
    target.seconds += session.total_elapsed_seconds || 0
  })

  return days
}

function formatHours(seconds) {
  return (seconds / 3600).toFixed(1)
}

export default function ReportsPage() {
  const { activeWorkspaceId } = useAuth()
  const [auditFilters, setAuditFilters] = useState({
    q: '',
    action: '',
    resourceType: '',
    actorUserId: '',
    fromDate: '',
    toDate: '',
    page: 1,
    limit: 10,
  })

  const { data: dashboardData } = useQuery({
    queryKey: ['dashboard', 'reports', activeWorkspaceId],
    queryFn: () => dashboardApi.getDashboard(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: tasksData } = useQuery({
    queryKey: ['tasks', 'reports', activeWorkspaceId],
    queryFn: () => tasksApi.getTasks({ workspace_id: activeWorkspaceId, limit: 200 }),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: focusHistory } = useQuery({
    queryKey: ['focus', 'history', 'reports'],
    queryFn: () => focusApi.getFocusSessions({ limit: 200 }),
  })

  const { data: aiUsage } = useQuery({
    queryKey: ['ai', 'usage', activeWorkspaceId],
    queryFn: () => aiApi.getAiUsage(activeWorkspaceId, { limit: 50 }),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })
  const canReadAudit = Boolean(rbacMe?.permissions?.audit?.read)

  const { data: auditMeta } = useQuery({
    queryKey: ['audit', 'meta', activeWorkspaceId],
    queryFn: () => auditApi.getAuditLogsMeta(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId && canReadAudit),
  })

  const { data: auditLogs, isLoading: auditLoading } = useQuery({
    queryKey: ['audit', 'logs', activeWorkspaceId, auditFilters],
    queryFn: () =>
      auditApi.getAuditLogs(activeWorkspaceId, {
        q: auditFilters.q || undefined,
        action: auditFilters.action || undefined,
        resource_type: auditFilters.resourceType || undefined,
        actor_user_id: auditFilters.actorUserId ? Number(auditFilters.actorUserId) : undefined,
        from_date: auditFilters.fromDate ? `${auditFilters.fromDate}T00:00:00` : undefined,
        to_date: auditFilters.toDate ? `${auditFilters.toDate}T23:59:59` : undefined,
        page: auditFilters.page,
        limit: auditFilters.limit,
      }),
    enabled: Boolean(activeWorkspaceId && canReadAudit),
  })

  const tasks = tasksData?.items || []
  const metrics = dashboardData?.metrics || {}
  const doneTasks = metrics.done_total ?? tasks.filter((task) => task.status === 'done').length
  const blockedTasks = metrics.blocked ?? tasks.filter((task) => task.status === 'blocked' || task.is_blocked).length
  const criticalTasks = metrics.critical ?? tasks.filter((task) => ['urgent', 'critical'].includes(task.priority)).length

  const focusSeries = useMemo(
    () => buildWeeklyFocusSeries(focusHistory?.items || []),
    [focusHistory?.items]
  )

  const focusMax = Math.max(...focusSeries.map((item) => item.seconds), 1)
  const totalAiCost = (aiUsage?.items || []).reduce((acc, row) => acc + Number(row.estimated_cost_usd || 0), 0)

  const applyAuditFilter = (field, value) => {
    setAuditFilters((prev) => ({ ...prev, [field]: value, page: 1 }))
  }

  const goAuditPage = (nextPage) => {
    setAuditFilters((prev) => ({ ...prev, page: nextPage }))
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <h1 className="text-3xl font-heading font-bold text-slate-900">Relatórios</h1>
        <p className="mt-1 text-slate-600">Visão de produtividade, foco, custo de IA e trilha de auditoria.</p>
      </Card>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Abertas" value={metrics.open || 0} />
        <StatCard label="Em progresso" value={metrics.in_progress || 0} tone="info" />
        <StatCard label="Atrasadas" value={metrics.overdue || 0} tone="danger" />
        <StatCard label="Concluídas" value={doneTasks} tone="success" />
        <StatCard label="Bloqueadas" value={blockedTasks} tone="warning" />
        <StatCard label="Críticas" value={criticalTasks} tone="danger" />
      </section>

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Card className="h-fit">
          <h2 className="mb-4 text-lg font-heading font-semibold text-slate-900">Tempo focado (7 dias)</h2>
          <div className="space-y-3">
            {focusSeries.map((day) => (
              <div key={day.key}>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                  <span>{day.label}</span>
                  <span>{formatHours(day.seconds)}h</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-teal-700"
                    style={{ width: `${Math.max(6, Math.round((day.seconds / focusMax) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="h-fit">
          <h2 className="mb-4 text-lg font-heading font-semibold text-slate-900">Uso de IA (OpenRouter)</h2>
          <div className="space-y-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
              Total de chamadas: <span className="font-semibold text-slate-900">{aiUsage?.total || 0}</span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
              Custo estimado (amostra): <span className="font-semibold text-slate-900">US$ {totalAiCost.toFixed(4)}</span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
              Features mais usadas:
              <ul className="mt-2 space-y-1 text-xs">
                {Object.entries(
                  (aiUsage?.items || []).reduce((acc, row) => {
                    acc[row.feature] = (acc[row.feature] || 0) + 1
                    return acc
                  }, {})
                )
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 4)
                  .map(([feature, count]) => (
                    <li key={feature} className="flex justify-between">
                      <span>{feature}</span>
                      <span className="font-semibold text-slate-900">{count}</span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        </Card>
      </section>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-heading font-semibold text-slate-900">Logs de auditoria</h2>
          <span className="text-xs text-slate-500">Total: {auditLogs?.total || 0}</span>
        </div>

        {!canReadAudit ? (
          <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
            Seu papel atual não possui acesso aos logs de auditoria.
          </p>
        ) : null}

        <div className={`mb-4 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-6 ${canReadAudit ? '' : 'opacity-50'}`}>
          <input
            className="input"
            placeholder="Buscar (action/resource)"
            value={auditFilters.q}
            onChange={(event) => applyAuditFilter('q', event.target.value)}
            disabled={!canReadAudit}
          />
          <select
            className="input"
            value={auditFilters.action}
            onChange={(event) => applyAuditFilter('action', event.target.value)}
            disabled={!canReadAudit}
          >
            <option value="">Todas actions</option>
            {(auditMeta?.actions || []).map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select
            className="input"
            value={auditFilters.resourceType}
            onChange={(event) => applyAuditFilter('resourceType', event.target.value)}
            disabled={!canReadAudit}
          >
            <option value="">Todos recursos</option>
            {(auditMeta?.resource_types || []).map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select
            className="input"
            value={auditFilters.actorUserId}
            onChange={(event) => applyAuditFilter('actorUserId', event.target.value)}
            disabled={!canReadAudit}
          >
            <option value="">Todos atores</option>
            {(auditMeta?.actor_user_ids || []).map((item) => (
              <option key={item} value={item}>user #{item}</option>
            ))}
          </select>
          <input
            type="date"
            className="input"
            value={auditFilters.fromDate}
            onChange={(event) => applyAuditFilter('fromDate', event.target.value)}
            disabled={!canReadAudit}
          />
          <input
            type="date"
            className="input"
            value={auditFilters.toDate}
            onChange={(event) => applyAuditFilter('toDate', event.target.value)}
            disabled={!canReadAudit}
          />
        </div>

        {canReadAudit && auditLoading ? (
          <p className="text-sm text-slate-500">Carregando auditoria...</p>
        ) : canReadAudit ? (
          <div className="space-y-2">
            {(auditLogs?.items || []).length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                Nenhum log para os filtros atuais.
              </p>
            ) : (
              (auditLogs?.items || []).map((log) => (
                <article key={log.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="font-semibold text-slate-900">{log.action}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-600">{log.resource_type} #{log.resource_id}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-600">ator #{log.actor_user_id}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{new Date(log.created_at).toLocaleString('pt-BR')}</p>
                </article>
              ))
            )}
          </div>
        ) : null}

        <div className={`mt-4 flex items-center justify-between ${canReadAudit ? '' : 'opacity-50'}`}>
          <span className="text-xs text-slate-500">
            Página {auditLogs?.page || 1} de {Math.max(auditLogs?.pages || 1, 1)}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => goAuditPage(Math.max(1, (auditLogs?.page || 1) - 1))}
              disabled={!canReadAudit || !auditLogs || (auditLogs.page || 1) <= 1}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => goAuditPage((auditLogs?.page || 1) + 1)}
              disabled={!canReadAudit || !auditLogs || (auditLogs.page || 1) >= (auditLogs.pages || 1)}
            >
              Próxima
            </button>
          </div>
        </div>
      </Card>
    </div>
  )
}
