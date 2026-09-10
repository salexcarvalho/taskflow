import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as billingApi from '../../../api/billing'
import { STATUS_COLORS, STATUS_LABELS } from '../constants/billingDisplay'
import StatCard from './StatCard'

export default function SubscribersTab() {
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'subscribers', page],
    queryFn: () => billingApi.getSubscribers({ page, limit: 20 }),
  })

  const subscribers = data?.items || []

  const filtered = subscribers.filter((subscriber) => {
    const normalizedSearch = search.toLowerCase()
    const matchSearch =
      !search ||
      subscriber.workspace_name?.toLowerCase().includes(normalizedSearch) ||
      subscriber.owner_email?.toLowerCase().includes(normalizedSearch)
    const matchPlan = !planFilter || subscriber.plan_code === planFilter
    const matchStatus = !statusFilter || subscriber.status === statusFilter
    return matchSearch && matchPlan && matchStatus
  })

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Assinantes na página" value={subscribers.length} />
        <StatCard label="Total de assinantes" value={data?.total ?? '—'} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          className="input h-9 min-w-[200px] flex-1 rounded-lg text-sm"
          placeholder="Buscar por workspace ou e-mail do dono..."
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
          <option value="active">Ativo</option>
          <option value="past_due">Em atraso</option>
          <option value="cancelled">Cancelado</option>
          <option value="trialing">Trial</option>
        </select>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando assinantes...</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[color:var(--border)] bg-[color:var(--bg-elevated)]">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Workspace</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Dono</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Plano</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Valor mensal</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Período atual</th>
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
                  <tr key={subscriber.workspace_id} className="bg-[color:var(--bg-surface)] hover:bg-[color:var(--bg-soft)]">
                    <td className="px-4 py-3 font-semibold text-slate-900">{subscriber.workspace_name}</td>
                    <td className="px-4 py-3 text-slate-600">{subscriber.owner_email || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[color:var(--color-primary-light)] px-2 py-0.5 text-xs font-bold uppercase text-[color:var(--color-primary-dark)]">
                        {subscriber.plan_code}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[subscriber.status] || 'bg-slate-100 text-slate-500'}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {STATUS_LABELS[subscriber.status] || subscriber.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {Number(subscriber.monthly_price_usd || 0).toLocaleString('pt-BR', { style: 'currency', currency: subscriber.currency || 'BRL' })}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {subscriber.current_period_end ? new Date(subscriber.current_period_end).toLocaleDateString('pt-BR') : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {data && data.pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm text-slate-500">
          <button
            type="button"
            className="task-icon-button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ←
          </button>
          <span>{page} / {data.pages}</span>
          <button
            type="button"
            className="task-icon-button"
            disabled={page >= data.pages}
            onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
          >
            →
          </button>
        </div>
      ) : null}
    </div>
  )
}
