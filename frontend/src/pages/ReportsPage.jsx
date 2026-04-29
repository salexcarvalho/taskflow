import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import * as reportsApi from '../api/reports'
import { Card, StatCard } from '../components/ui'

const dayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })

function formatHours(seconds) {
  return (Number(seconds || 0) / 3600).toFixed(1)
}

export default function ReportsPage() {
  const { activeWorkspaceId } = useAuth()

  const { data: summary, isLoading } = useQuery({
    queryKey: ['reports', 'summary', activeWorkspaceId],
    queryFn: () => reportsApi.getReportsSummary(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const metrics = summary?.metrics || {}
  const focusSeries = useMemo(
    () => (summary?.focus_week || []).map((item) => ({
      ...item,
      label: dayFormatter.format(new Date(`${item.date}T00:00:00`)),
    })),
    [summary?.focus_week],
  )
  const focusMax = Math.max(...focusSeries.map((item) => item.seconds || 0), 1)
  const featureEntries = Object.entries(summary?.ai_usage?.by_feature || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <h1 className="text-3xl font-heading font-bold text-slate-900">Relatórios</h1>
        <p className="mt-1 text-slate-600">Visão consolidada de produtividade, foco e uso de IA do workspace.</p>
      </Card>

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando relatórios...</p>
        </Card>
      ) : null}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Abertas" value={metrics.open || 0} />
        <StatCard label="Em progresso" value={metrics.in_progress || 0} tone="info" />
        <StatCard label="Atrasadas" value={metrics.overdue || 0} tone="danger" />
        <StatCard label="Concluídas" value={metrics.done_total || 0} tone="success" />
        <StatCard label="Bloqueadas" value={metrics.blocked || 0} tone="warning" />
        <StatCard label="Críticas" value={metrics.critical || 0} tone="danger" />
      </section>

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Card className="h-fit">
          <h2 className="mb-4 text-lg font-heading font-semibold text-slate-900">Distribuição por status</h2>
          <div className="space-y-2">
            {Object.entries(summary?.by_status || {}).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-2 text-sm">
                <span className="font-semibold text-slate-700">{status}</span>
                <span className="font-heading text-lg font-bold text-slate-900">{count}</span>
              </div>
            ))}
            {Object.keys(summary?.by_status || {}).length === 0 ? (
              <p className="text-sm text-slate-500">Sem tarefas para os filtros atuais.</p>
            ) : null}
          </div>
        </Card>

        <Card className="h-fit">
          <h2 className="mb-4 text-lg font-heading font-semibold text-slate-900">Tempo focado (7 dias)</h2>
          <div className="space-y-3">
            {focusSeries.map((day) => (
              <div key={day.date}>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                  <span>{day.label}</span>
                  <span>{formatHours(day.seconds)}h</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-teal-700"
                    style={{ width: `${Math.max(6, Math.round(((day.seconds || 0) / focusMax) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card className="h-fit">
        <h2 className="mb-4 text-lg font-heading font-semibold text-slate-900">Uso de IA</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Total de chamadas: <span className="font-semibold text-slate-900">{summary?.ai_usage?.total_requests || 0}</span>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Custo estimado: <span className="font-semibold text-slate-900">US$ {Number(summary?.ai_usage?.estimated_cost_usd || 0).toFixed(4)}</span>
          </div>
        </div>
        <div className="mt-3 space-y-1 text-sm">
          {featureEntries.map(([feature, count]) => (
            <div key={feature} className="flex justify-between rounded-lg border border-slate-200 px-3 py-2">
              <span>{feature}</span>
              <span className="font-semibold text-slate-900">{count}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
