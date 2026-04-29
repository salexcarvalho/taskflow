import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import * as billingApi from '../api/billing'
import * as rbacApi from '../api/rbac'
import { Card, Button } from '../components/ui'

const STATUS_COLORS = {
  Active: 'bg-emerald-100 text-emerald-700',
  'Past Due': 'bg-rose-100 text-rose-700',
  Canceled: 'bg-slate-100 text-slate-500',
  Trialing: 'bg-blue-100 text-blue-700',
}

const STATUS_LABELS = {
  Active: 'Ativo',
  'Past Due': 'Em atraso',
  Canceled: 'Cancelado',
  Trialing: 'Em teste',
  checkout_pending: 'Checkout pendente',
}

const DISPUTE_STATUS = {
  'ACTION REQUIRED': 'bg-rose-100 text-rose-700',
  'UNDER REVIEW': 'bg-amber-100 text-amber-700',
  WON: 'bg-emerald-100 text-emerald-700',
  LOST: 'bg-slate-100 text-slate-500',
}

const DISPUTE_STATUS_LABELS = {
  'ACTION REQUIRED': 'Ação necessária',
  'UNDER REVIEW': 'Em análise',
  WON: 'Ganha',
  LOST: 'Perdida',
}

function StatCard({ label, value, delta }) {
  const positive = delta && !delta.startsWith('-')
  return (
    <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{value}</p>
      {delta ? (
        <p className={`mt-0.5 text-xs font-semibold ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>{delta}</p>
      ) : null}
    </div>
  )
}

function OverviewTab({ workspaceId, canManageBilling }) {
  const [msg, setMsg] = useState('')
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const checkoutStatus = searchParams.get('checkout')

  const { data: subscription } = useQuery({
    queryKey: ['billing', 'subscription', workspaceId],
    queryFn: () => billingApi.getSubscription(workspaceId),
    enabled: Boolean(workspaceId && canManageBilling),
  })

  const checkoutMutation = useMutation({
    mutationFn: ({ planCode }) =>
      billingApi.createCheckoutSession({
        workspace_id: workspaceId,
        plan_code: planCode,
        success_url: `${window.location.origin}/billing?checkout=success`,
        cancel_url: `${window.location.origin}/billing?checkout=cancel`,
      }),
    onSuccess: (payload) => {
      if (payload?.checkout_url) window.location.href = payload.checkout_url
    },
    onError: (err) => setMsg(err?.response?.data?.detail || 'Falha ao iniciar checkout.'),
  })

  const portalMutation = useMutation({
    mutationFn: () =>
      billingApi.createPortalSession({
        workspace_id: workspaceId,
        return_url: `${window.location.origin}/billing`,
      }),
    onSuccess: (payload) => {
      if (payload?.portal_url) window.location.href = payload.portal_url
    },
    onError: (err) => setMsg(err?.response?.data?.detail || 'Falha ao abrir portal.'),
  })

  const syncMutation = useMutation({
    mutationFn: () => billingApi.syncSubscription(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing', 'subscription', workspaceId] })
      setMsg('Assinatura sincronizada.')
    },
    onError: (err) => setMsg(err?.response?.data?.detail || 'Falha ao sincronizar.'),
  })

  if (!canManageBilling) {
    return <p className="text-sm text-slate-500">Seu papel não possui acesso ao financeiro.</p>
  }

  const isBlocked = subscription?.is_blocked

  return (
    <div className="space-y-5">
      {checkoutStatus === 'success' ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
          Checkout concluído. Aguarde a confirmação do webhook para liberar a assinatura.
        </div>
      ) : null}

      {checkoutStatus === 'cancel' ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700">
          Checkout cancelado. Nenhuma alteração de plano foi aplicada.
        </div>
      ) : null}

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>
      ) : null}

      {isBlocked ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
          ⚠️ Assinatura bloqueada. Regularize o pagamento para restaurar o acesso.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Plano" value={subscription?.plan_code || 'free'} />
        <StatCard label="Status" value={STATUS_LABELS[subscription?.status] || subscription?.status || 'Ativo'} />
        <StatCard label="Bloqueado" value={isBlocked ? 'Sim' : 'Não'} />
      </div>

      <Card>
        <div className="space-y-1">
          <p className="text-sm text-slate-600">
            Valor mensal:{' '}
            <span className="font-semibold text-slate-900">
              {Number(subscription?.monthly_price_usd || 0).toFixed(2)} {subscription?.currency || 'BRL'}
            </span>
          </p>
          <p className="text-sm text-slate-600">
            Próximo período:{' '}
            <span className="font-semibold text-slate-900">
              {subscription?.current_period_end
                ? new Date(subscription.current_period_end).toLocaleDateString('pt-BR')
                : '—'}
            </span>
          </p>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => checkoutMutation.mutate({ planCode: 'pro' })} disabled={checkoutMutation.isPending}>
          Upgrade para Pro
        </Button>
        <Button variant="secondary" onClick={() => checkoutMutation.mutate({ planCode: 'business' })} disabled={checkoutMutation.isPending}>
          Business
        </Button>
        <Button variant="ghost" onClick={() => portalMutation.mutate()} disabled={portalMutation.isPending}>
          {portalMutation.isPending ? 'Abrindo portal...' : 'Gerenciar cobrança'}
        </Button>
        <Button variant="ghost" onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
          {syncMutation.isPending ? 'Sincronizando...' : 'Sincronizar assinatura'}
        </Button>
      </div>
      <p className="text-xs text-slate-400">
        Se o Stripe não estiver configurado, os botões de checkout/portal retornarão indisponível.
      </p>
    </div>
  )
}

function SubscribersTab({ workspaceId }) {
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

  const filtered = subscribers.filter((s) => {
    const matchSearch =
      !search ||
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase()) ||
      s.company?.toLowerCase().includes(search.toLowerCase())
    const matchPlan = !planFilter || s.plan === planFilter
    const matchStatus = !statusFilter || s.status === statusFilter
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
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input h-9 rounded-lg text-sm" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="">Todos os planos</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="business">Business</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select className="input h-9 rounded-lg text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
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
                filtered.map((s) => (
                  <tr key={s.id} className="bg-[color:var(--bg-surface)] hover:bg-[color:var(--bg-soft)]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--color-primary-light)] text-xs font-bold text-[color:var(--color-primary-dark)]">
                          {(s.name || 'U').slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">{s.name || '—'}</p>
                          <p className="text-xs text-slate-500">{s.company || ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[color:var(--color-primary-light)] px-2 py-0.5 text-xs font-bold uppercase text-[color:var(--color-primary-dark)]">
                        {s.plan || 'free'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[s.status] || 'bg-slate-100 text-slate-500'}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {STATUS_LABELS[s.status] || s.status || 'Ativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.renewal_date ? new Date(s.renewal_date).toLocaleDateString('pt-BR') : '—'}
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

function ChargebacksTab({ workspaceId }) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'disputes', workspaceId],
    queryFn: () => billingApi.getDisputes(),
    enabled: Boolean(workspaceId),
  })

  const disputes = data?.items || []
  const stats = data?.stats || {}

  const filtered = disputes.filter((d) => {
    const matchSearch = !search || d.transaction_id?.toLowerCase().includes(search.toLowerCase())
    const matchFilter =
      filter === 'all' ||
      (filter === 'action_required' && d.status === 'ACTION REQUIRED') ||
      (filter === 'under_review' && d.status === 'UNDER REVIEW')
    return matchSearch && matchFilter
  })

  const actionRequired = disputes.filter((d) => d.status === 'ACTION REQUIRED').length
  const underReview = disputes.filter((d) => d.status === 'UNDER REVIEW').length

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
          onChange={(e) => setSearch(e.target.value)}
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
            filtered.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm ${
                    d.status === 'ACTION REQUIRED' ? 'bg-rose-100 text-rose-600' :
                    d.status === 'WON' ? 'bg-emerald-100 text-emerald-600' :
                    d.status === 'LOST' ? 'bg-slate-100 text-slate-500' :
                    'bg-amber-100 text-amber-600'
                  }`}>
                    {d.status === 'ACTION REQUIRED' ? '!' : d.status === 'WON' ? '✓' : d.status === 'LOST' ? '×' : '~'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{d.transaction_id}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${DISPUTE_STATUS[d.status] || 'bg-slate-100 text-slate-500'}`}>
                        {DISPUTE_STATUS_LABELS[d.status] || d.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{d.reason} • Customer ID: {d.customer_id}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-900">
                    R$ {Number(d.amount || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <p className={`text-xs font-semibold ${d.status === 'ACTION REQUIRED' ? 'text-rose-600' : 'text-slate-500'}`}>
                    {d.deadline || d.updated_at || ''}
                  </p>
                </div>
                <Button size="sm" variant={d.status === 'ACTION REQUIRED' ? 'primary' : 'ghost'}>
                  {d.status === 'ACTION REQUIRED' ? 'Enviar evidências' :
                   d.status === 'UNDER REVIEW' ? 'Ver caso' :
                   d.status === 'LOST' ? 'Trilha de auditoria' : 'Detalhes'}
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

const TABS = [
  { id: 'overview', label: 'Visão Geral' },
  { id: 'subscribers', label: 'Assinantes' },
  { id: 'chargebacks', label: 'Contestações' },
]

export default function BillingPage() {
  const [activeTab, setActiveTab] = useState('overview')
  const { activeWorkspaceId } = useAuth()

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const canManageBilling = Boolean(rbacMe?.permissions?.billing?.manage)

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <h1 className="text-3xl font-heading font-bold text-slate-900">Visão financeira</h1>
        <p className="mt-1 text-slate-500">Gerencie assinaturas, receita recorrente e disputas em tempo real.</p>
      </Card>

      <div className="flex gap-1 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-1 w-fit">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[color:var(--bg-surface)] text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && <OverviewTab workspaceId={activeWorkspaceId} canManageBilling={canManageBilling} />}
      {activeTab === 'subscribers' && <SubscribersTab workspaceId={activeWorkspaceId} />}
      {activeTab === 'chargebacks' && <ChargebacksTab workspaceId={activeWorkspaceId} />}
    </div>
  )
}
