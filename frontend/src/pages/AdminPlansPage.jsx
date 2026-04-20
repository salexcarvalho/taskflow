import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as billingApi from '../api/billing'
import { Button, Card } from '../components/ui'

const EMPTY_PLAN = {
  name: '',
  code: '',
  monthly_price_brl: '',
  annual_price_brl: '',
  max_workspaces: '',
  max_members: '',
  storage_gb: '',
  features: '',
  is_active: true,
}

function PlanModal({ plan, onClose, onSave, saving }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: plan || EMPTY_PLAN,
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-heading font-bold text-slate-900">
          {plan?.id ? 'Editar plano' : 'Novo plano'}
        </h2>
        <form onSubmit={handleSubmit(onSave)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Nome *</label>
              <input className="input" placeholder="Ex.: Pro" {...register('name', { required: true })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Código *</label>
              <input className="input" placeholder="Ex.: pro" {...register('code', { required: true })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Preço mensal (BRL)</label>
              <input type="number" step="0.01" className="input" placeholder="49.00" {...register('monthly_price_brl')} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Preço anual (BRL)</label>
              <input type="number" step="0.01" className="input" placeholder="470.00" {...register('annual_price_brl')} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Workspaces</label>
              <input type="number" className="input" placeholder="3" {...register('max_workspaces')} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Membros</label>
              <input type="number" className="input" placeholder="25" {...register('max_members')} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Storage (GB)</label>
              <input type="number" className="input" placeholder="10" {...register('storage_gb')} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">Features (uma por linha)</label>
            <textarea className="input" rows={3} placeholder="Boards ilimitados&#10;Integração com Slack&#10;Suporte prioritário" {...register('features')} />
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="is_active" className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]" {...register('is_active')} />
            <label htmlFor="is_active" className="text-sm font-semibold text-slate-700">Plano ativo</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Salvando...' : 'Salvar plano'}</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

const PLAN_HIGHLIGHTS = {
  free: { color: 'bg-slate-100 text-slate-600', badge: 'FREE' },
  pro: { color: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]', badge: 'PRO ⭐' },
  business: { color: 'bg-blue-100 text-blue-700', badge: 'BUSINESS' },
  enterprise: { color: 'bg-purple-100 text-purple-700', badge: 'ENTERPRISE' },
}

export default function AdminPlansPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState(null)
  const [msg, setMsg] = useState('')
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'admin-plans'],
    queryFn: billingApi.getPlans,
  })

  const plans = data?.plans || data || []

  const saveMutation = useMutation({
    mutationFn: async (values) => {
      const payload = {
        ...values,
        monthly_price_brl: values.monthly_price_brl ? Number(values.monthly_price_brl) : 0,
        annual_price_brl: values.annual_price_brl ? Number(values.annual_price_brl) : 0,
        max_workspaces: values.max_workspaces ? Number(values.max_workspaces) : null,
        max_members: values.max_members ? Number(values.max_members) : null,
        storage_gb: values.storage_gb ? Number(values.storage_gb) : null,
      }
      // endpoint to be implemented: POST /billing/plans (admin)
      const res = await fetch('/api/billing/plans', {
        method: editingPlan?.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error('Falha ao salvar.')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing', 'admin-plans'] })
      setModalOpen(false)
      setEditingPlan(null)
      setMsg('Plano salvo com sucesso.')
      setTimeout(() => setMsg(''), 3000)
    },
    onError: () => {
      setMsg('Erro ao salvar plano.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const openNew = () => { setEditingPlan(null); setModalOpen(true) }
  const openEdit = (plan) => { setEditingPlan(plan); setModalOpen(true) }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Planos de Assinatura</h1>
          <p className="mt-1 text-slate-500">Configure os planos disponíveis no sistema.</p>
        </div>
        <Button onClick={openNew}>+ Novo Plano</Button>
      </div>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>
      ) : null}

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando planos...</p>
      ) : plans.length === 0 ? (
        /* Fallback com planos estáticos para visualização */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { code: 'free', name: 'Free', monthly: 0, annual: 0, members: 5, workspaces: 1, storage: 1, features: ['1 workspace', '5 membros', '1 GB storage', 'Boards básicos'] },
            { code: 'pro', name: 'Pro', monthly: 49, annual: 470, members: 25, workspaces: 3, storage: 10, features: ['3 workspaces', '25 membros', '10 GB storage', 'Boards ilimitados', 'Relatórios'] },
            { code: 'business', name: 'Business', monthly: 149, annual: 1430, members: 100, workspaces: 10, storage: 50, features: ['10 workspaces', '100 membros', '50 GB storage', 'RBAC avançado', 'API access', 'SSO'] },
            { code: 'enterprise', name: 'Enterprise', monthly: null, annual: null, members: null, workspaces: null, storage: null, features: ['Ilimitado', 'SLA dedicado', 'Onboarding custom', 'Contrato enterprise'] },
          ].map((plan) => {
            const hl = PLAN_HIGHLIGHTS[plan.code] || PLAN_HIGHLIGHTS.free
            return (
              <Card key={plan.code} className="flex flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${hl.color}`}>{hl.badge}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">Ativo</span>
                </div>
                <h3 className="text-xl font-heading font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-1 text-2xl font-heading font-bold text-slate-900">
                  {plan.monthly === null ? 'Sob consulta' : plan.monthly === 0 ? 'Grátis' : `R$ ${plan.monthly}/mês`}
                </p>
                {plan.annual ? (
                  <p className="text-xs text-slate-500">ou R$ {plan.annual}/ano (-{Math.round(100 - (plan.annual / (plan.monthly * 12)) * 100)}%)</p>
                ) : null}
                <ul className="mt-3 flex-1 space-y-1.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5 text-sm text-slate-600">
                      <span className="text-[color:var(--color-primary-dark)]">✓</span> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => openEdit({ ...plan, is_active: true })}>Editar</Button>
                  <Button size="sm" variant="ghost" className="text-rose-600">Desativar</Button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const hl = PLAN_HIGHLIGHTS[plan.code] || PLAN_HIGHLIGHTS.free
            const featureList = typeof plan.features === 'string'
              ? plan.features.split('\n').filter(Boolean)
              : plan.features || []
            return (
              <Card key={plan.id || plan.code} className="flex flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${hl.color}`}>{hl.badge || plan.name.toUpperCase()}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${plan.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {plan.is_active ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
                <h3 className="text-xl font-heading font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-1 text-2xl font-heading font-bold text-slate-900">
                  {plan.monthly_price_brl == null ? 'Sob consulta' : plan.monthly_price_brl === 0 ? 'Grátis' : `R$ ${plan.monthly_price_brl}/mês`}
                </p>
                <ul className="mt-3 flex-1 space-y-1.5">
                  {featureList.map((f, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-sm text-slate-600">
                      <span className="text-[color:var(--color-primary-dark)]">✓</span> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(plan)}>Editar</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {modalOpen ? (
        <PlanModal
          plan={editingPlan}
          onClose={() => { setModalOpen(false); setEditingPlan(null) }}
          onSave={(values) => saveMutation.mutate(values)}
          saving={saveMutation.isPending}
        />
      ) : null}
    </div>
  )
}
