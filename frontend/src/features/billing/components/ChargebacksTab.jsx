import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as billingApi from '../../../api/billing'
import StatCard from './StatCard'

const EVENT_TYPE_LABELS = {
  'invoice.payment_failed': 'Falha de pagamento',
  'charge.dispute.created': 'Disputa aberta',
  'charge.dispute.updated': 'Disputa atualizada',
}

function getDisputeTone(status) {
  if (status === 'failed') return 'bg-rose-100 text-rose-600'
  if (status === 'completed') return 'bg-emerald-100 text-emerald-600'
  return 'bg-amber-100 text-amber-600'
}

export default function ChargebacksTab() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'disputes', page],
    queryFn: () => billingApi.getDisputes({ page, limit: 20 }),
  })

  const disputes = data?.items || []

  const filtered = disputes.filter((dispute) => {
    if (!search) return true
    const normalizedSearch = search.toLowerCase()
    return dispute.workspace_name?.toLowerCase().includes(normalizedSearch)
  })

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Disputas na página" value={disputes.length} />
        <StatCard label="Total de disputas" value={data?.total ?? '—'} />
      </div>

      <input
        type="search"
        className="input h-9 w-64 rounded-lg text-sm"
        placeholder="Buscar por workspace..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando disputas...</p>
      ) : (
        <div className="space-y-2">
          {filtered.length === 0 ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
              Nenhuma disputa encontrada.
            </p>
          ) : (
            filtered.map((dispute) => (
              <div
                key={dispute.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{dispute.workspace_name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${getDisputeTone(dispute.status)}`}>
                      {dispute.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{EVENT_TYPE_LABELS[dispute.event_type] || dispute.event_type}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-900">
                    {Number(dispute.amount_usd || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </p>
                  <p className="text-xs text-slate-500">
                    {dispute.created_at ? new Date(dispute.created_at).toLocaleDateString('pt-BR') : ''}
                  </p>
                </div>
              </div>
            ))
          )}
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
