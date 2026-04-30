import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as billingApi from '../../../api/billing'
import { Button } from '../../../components/ui'
import { DISPUTE_STATUS, DISPUTE_STATUS_LABELS } from '../constants/billingDisplay'
import StatCard from './StatCard'

function getDisputeIcon(status) {
  if (status === 'ACTION REQUIRED') return '!'
  if (status === 'WON') return '✓'
  if (status === 'LOST') return '×'
  return '~'
}

function getDisputeTone(status) {
  if (status === 'ACTION REQUIRED') return 'bg-rose-100 text-rose-600'
  if (status === 'WON') return 'bg-emerald-100 text-emerald-600'
  if (status === 'LOST') return 'bg-slate-100 text-slate-500'
  return 'bg-amber-100 text-amber-600'
}

function getDisputeActionLabel(status) {
  if (status === 'ACTION REQUIRED') return 'Enviar evidências'
  if (status === 'UNDER REVIEW') return 'Ver caso'
  if (status === 'LOST') return 'Trilha de auditoria'
  return 'Detalhes'
}

export default function ChargebacksTab({ workspaceId }) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'disputes', workspaceId],
    queryFn: () => billingApi.getDisputes(),
    enabled: Boolean(workspaceId),
  })

  const disputes = data?.items || []
  const stats = data?.stats || {}

  const filtered = disputes.filter((dispute) => {
    const matchSearch = !search || dispute.transaction_id?.toLowerCase().includes(search.toLowerCase())
    const matchFilter =
      filter === 'all' ||
      (filter === 'action_required' && dispute.status === 'ACTION REQUIRED') ||
      (filter === 'under_review' && dispute.status === 'UNDER REVIEW')
    return matchSearch && matchFilter
  })

  const actionRequired = disputes.filter((dispute) => dispute.status === 'ACTION REQUIRED').length
  const underReview = disputes.filter((dispute) => dispute.status === 'UNDER REVIEW').length

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Contestações ativas" value={stats.active_disputes ?? disputes.length} delta={stats.disputes_delta} />
        <StatCard label="Perda potencial" value={stats.potential_loss ? `R$ ${Number(stats.potential_loss).toLocaleString('pt-BR')}` : '—'} />
        <StatCard label="Taxa de sucesso" value={stats.win_rate ? `${stats.win_rate}%` : '—'} />
        <StatCard label="Tempo médio de resposta" value={stats.avg_response_time || '—'} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-[color:var(--border)] p-0.5">
          {[
            { key: 'all', label: 'Todos os casos' },
            { key: 'action_required', label: `Ação necessária (${actionRequired})` },
            { key: 'under_review', label: `Em análise (${underReview})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.key ? 'bg-[color:var(--color-primary-dark)] text-white' : 'text-slate-600 hover:bg-[color:var(--bg-soft)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="input h-9 w-52 rounded-lg text-sm"
          placeholder="Buscar ID da transação..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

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
                <div className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${getDisputeTone(dispute.status)}`}>
                    {getDisputeIcon(dispute.status)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{dispute.transaction_id}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${DISPUTE_STATUS[dispute.status] || 'bg-slate-100 text-slate-500'}`}>
                        {DISPUTE_STATUS_LABELS[dispute.status] || dispute.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{dispute.reason} • Customer ID: {dispute.customer_id}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-900">
                    R$ {Number(dispute.amount || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <p className={`text-xs font-semibold ${dispute.status === 'ACTION REQUIRED' ? 'text-rose-600' : 'text-slate-500'}`}>
                    {dispute.deadline || dispute.updated_at || ''}
                  </p>
                </div>
                <Button size="sm" variant={dispute.status === 'ACTION REQUIRED' ? 'primary' : 'ghost'}>
                  {getDisputeActionLabel(dispute.status)}
                </Button>
              </div>
            ))
          )}
        </div>
      )}
      <p className="text-right text-xs text-slate-400">Mostrando {filtered.length} de {disputes.length} contestações</p>
    </div>
  )
}