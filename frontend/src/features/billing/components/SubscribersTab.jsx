import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as billingApi from '../../../api/billing'
import { Button } from '../../../components/ui'
import { STATUS_COLORS, STATUS_LABELS } from '../constants/billingDisplay'
import StatCard from './StatCard'

export default function SubscribersTab({ workspaceId }) {
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'subscribers', workspaceId],
    queryFn: () => billingApi.getSubscribers(),
    enabled: Boolean(workspaceId),
  })

  const subscribers = data?.items || []
  const stats = data?.stats || {}

  const filtered = subscribers.filter((subscriber) => {
    const normalizedSearch = search.toLowerCase()
    const matchSearch =
      !search ||
      subscriber.name?.toLowerCase().includes(normalizedSearch) ||
      subscriber.email?.toLowerCase().includes(normalizedSearch) ||
      subscriber.company?.toLowerCase().includes(normalizedSearch)
    const matchPlan = !planFilter || subscriber.plan === planFilter
    const matchStatus = !statusFilter || subscriber.status === statusFilter
    return matchSearch && matchPlan && matchStatus
  })

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Assinaturas ativas" value={stats.total_active?.toLocaleString() || '—'} delta={stats.total_active_delta} />
        <StatCard label="MRR mensal" value={stats.mrr ? `R$ ${Number(stats.mrr).toLocaleString('pt-BR')}` : '—'} delta={stats.mrr_delta} />
        <StatCard label="Taxa de churn" value={stats.churn_rate ? `${stats.churn_rate}%` : '—'} delta={stats.churn_rate_delta} />
        <StatCard label="Renovações pendentes" value={stats.pending_renewals ?? '—'} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          className="input h-9 min-w-[200px] flex-1 rounded-lg text-sm"
          placeholder="Buscar por nome, email ou empresa..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="input h-9 rounded-lg text-sm" value={planFilter} onChange={(event) => setPlanFilter(event.target.value)}>
          <option value="">Todos os planos</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="business">Business</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select className="input h-9 rounded-lg text-sm" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Todos os status</option>
          <option value="Active">Ativo</option>
          <option value="Past Due">Em atraso</option>
          <option value="Canceled">Cancelado</option>
        </select>
        <Button variant="secondary" size="sm">↓ Exportar CSV</Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando assinantes...</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[color:var(--border)] bg-[color:var(--bg-elevated)]">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Assinante</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">E-mail</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Plano</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Renovação</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-sm text-slate-400">
                    Nenhum assinante encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((subscriber) => (
                  <tr key={subscriber.id} className="bg-[color:var(--bg-surface)] hover:bg-[color:var(--bg-soft)]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--color-primary-light)] text-xs font-bold text-[color:var(--color-primary-dark)]">
                          {(subscriber.name || 'U').slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">{subscriber.name || '—'}</p>
                          <p className="text-xs text-slate-500">{subscriber.company || ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{subscriber.email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[color:var(--color-primary-light)] px-2 py-0.5 text-xs font-bold uppercase text-[color:var(--color-primary-dark)]">
                        {subscriber.plan || 'free'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[subscriber.status] || 'bg-slate-100 text-slate-500'}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {STATUS_LABELS[subscriber.status] || subscriber.status || 'Ativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {subscriber.renewal_date ? new Date(subscriber.renewal_date).toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button type="button" className="task-icon-button" aria-label="Ações">
                        ⋮
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}