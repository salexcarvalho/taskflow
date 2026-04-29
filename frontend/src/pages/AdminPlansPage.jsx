import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as billingApi from '../api/billing'
import { buildPlanDraft, buildPlanUpdatePayload, getAnnualDiscount, normalizePlanCatalog } from '../lib/planCatalog'
import { Button, Card } from '../components/ui'

const PLAN_HIGHLIGHTS = {
  free: { color: 'bg-slate-100 text-slate-600', badge: 'FREE' },
  pro: { color: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]', badge: 'PRO ⭐' },
  business: { color: 'bg-blue-100 text-blue-700', badge: 'BUSINESS' },
  enterprise: { color: 'bg-purple-100 text-purple-700', badge: 'ENTERPRISE' },
}

export default function AdminPlansPage() {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState({})
  const [feedback, setFeedback] = useState('')

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['billing', 'admin-plans'],
    queryFn: billingApi.getAdminPlans,
  })

  const plans = useMemo(() => normalizePlanCatalog(data, { includeInactive: true }), [data])
  const hasPlans = plans.length > 0
  const showEmptyState = !isLoading && !isError && !hasPlans
  const showPlans = !isLoading && !isError && hasPlans
  const isSuccessFeedback = feedback.includes('salvo')

  useEffect(() => {
    if (plans.length === 0) return

    setDrafts((current) => {
      const nextDrafts = { ...current }
      plans.forEach((plan) => {
        nextDrafts[plan.code] = buildPlanDraft(plan)
      })
      return nextDrafts
    })
  }, [plans])

  const updatePlanMutation = useMutation({
    mutationFn: ({ planCode, payload }) => billingApi.updatePlan(planCode, payload),
    onSuccess: (_, variables) => {
      setFeedback(`Plano ${variables.planCode.toUpperCase()} salvo e propagado para onboarding e pricing.`)
      queryClient.invalidateQueries({ queryKey: ['billing'] })
    },
    onError: (mutationError) => {
      setFeedback(mutationError?.response?.data?.detail || mutationError?.message || 'Não foi possível salvar o plano.')
    },
  })

  const activePlansCount = plans.filter((plan) => plan.is_active).length
  const highlightedPlansCount = plans.filter((plan) => plan.highlight).length
  const contactSalesCount = plans.filter((plan) => plan.contact_sales).length

  const handleDraftChange = (planCode, field, value) => {
    setDrafts((current) => ({
      ...current,
      [planCode]: {
        ...current[planCode],
        [field]: value,
      },
    }))
  }

  const handleSave = (planCode) => {
    setFeedback('')
    updatePlanMutation.mutate({
      planCode,
      payload: buildPlanUpdatePayload(drafts[planCode]),
    })
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Planos de Assinatura</h1>
          <p className="mt-1 text-slate-500">
            Edição central do catálogo consumido pela tela pública inicial, onboarding e fluxos de billing.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Atualizando...' : 'Atualizar catálogo'}
        </Button>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Planos catalogados</p>
          <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{plans.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Planos ativos</p>
          <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{activePlansCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Destaques / vendas</p>
          <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{highlightedPlansCount + contactSalesCount}</p>
        </Card>
      </div>

      {feedback ? (
        <Card className={`p-4 ${isSuccessFeedback ? 'border border-emerald-200 bg-emerald-50' : 'border border-rose-200 bg-rose-50'}`}>
          <p className={`text-sm font-semibold ${isSuccessFeedback ? 'text-emerald-700' : 'text-rose-700'}`}>{feedback}</p>
        </Card>
      ) : null}

      {isError ? (
        <Card className="border border-rose-200 bg-rose-50 p-4">
          <p className="text-sm font-semibold text-rose-700">Não foi possível carregar o catálogo de planos.</p>
          <p className="mt-1 text-sm text-rose-700/90">
            {error?.response?.data?.detail || error?.message || 'Erro inesperado ao consultar /billing/plans/catalog.'}
          </p>
        </Card>
      ) : null}

      {isLoading ? <p className="text-sm text-slate-500">Carregando planos...</p> : null}

      {showEmptyState ? (
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-900">Nenhum plano retornado pela API.</p>
          <p className="mt-1 text-sm text-slate-500">
            Verifique a configuração de billing no backend para garantir que o endpoint administrativo esteja retornando itens.
          </p>
        </Card>
      ) : null}

      {showPlans ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {plans.map((plan) => {
            const draft = drafts[plan.code] || buildPlanDraft(plan)
            const hl = PLAN_HIGHLIGHTS[String(plan.code || '').toLowerCase()] || PLAN_HIGHLIGHTS.free
            const annualDiscount = getAnnualDiscount(plan)
            const isSaving = updatePlanMutation.isPending && updatePlanMutation.variables?.planCode === plan.code
            const hasDescription = Boolean(plan.description)
            const hasAnnualDiscount = annualDiscount !== null
            const canSave = draft.name.trim().length > 0 && !isSaving
            const planBadgeLabel = hl.badge ?? plan.name.toUpperCase()
            const showContactSalesBadge = Boolean(plan.contact_sales)
            let availabilityClassName = 'bg-slate-200 text-slate-600'
            let availabilityLabel = 'Oculto'
            let priceLabel = `R$ ${plan.monthly_price_brl}/mês`

            if (plan.is_active) {
              availabilityClassName = 'bg-emerald-100 text-emerald-700'
              availabilityLabel = 'Ativo'
            }

            if (plan.monthly_price_brl == null) {
              priceLabel = 'Sob consulta'
            } else if (plan.monthly_price_brl === 0) {
              priceLabel = 'Grátis'
            }

            return (
              <Card key={plan.code} className="flex flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${hl.color}`}>
                    {planBadgeLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${availabilityClassName}`}>
                      {availabilityLabel}
                    </span>
                    {showContactSalesBadge ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                        Vendas
                      </span>
                    ) : null}
                  </div>
                </div>

                <h3 className="text-xl font-heading font-bold text-slate-900">{plan.name}</h3>

                {hasDescription ? <p className="mt-1 text-sm text-slate-500">{plan.description}</p> : null}

                <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{priceLabel}</p>

                {hasAnnualDiscount ? (
                  <p className="text-xs text-slate-500">ou R$ {plan.annual_price_brl}/ano (-{annualDiscount}%)</p>
                ) : null}

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Nome</span>
                    <input className="input" value={draft.name} onChange={(event) => handleDraftChange(plan.code, 'name', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Badge</span>
                    <input className="input" value={draft.badge} onChange={(event) => handleDraftChange(plan.code, 'badge', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600 sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Descrição</span>
                    <textarea className="input min-h-24 resize-y py-3" value={draft.description} onChange={(event) => handleDraftChange(plan.code, 'description', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Preço mensal</span>
                    <input type="number" min="0" step="0.01" className="input" value={draft.monthly_price_brl} onChange={(event) => handleDraftChange(plan.code, 'monthly_price_brl', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Preço anual</span>
                    <input type="number" min="0" step="0.01" className="input" value={draft.annual_price_brl} onChange={(event) => handleDraftChange(plan.code, 'annual_price_brl', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Workspaces</span>
                    <input type="number" min="0" className="input" value={draft.max_workspaces} onChange={(event) => handleDraftChange(plan.code, 'max_workspaces', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Membros</span>
                    <input type="number" min="0" className="input" value={draft.max_members} onChange={(event) => handleDraftChange(plan.code, 'max_members', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Storage (GB)</span>
                    <input type="number" min="0" className="input" value={draft.storage_gb} onChange={(event) => handleDraftChange(plan.code, 'storage_gb', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Botão</span>
                    <input className="input" value={draft.button_label} onChange={(event) => handleDraftChange(plan.code, 'button_label', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600 sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Stripe price ID</span>
                    <input className="input" value={draft.stripe_price_id} onChange={(event) => handleDraftChange(plan.code, 'stripe_price_id', event.target.value)} placeholder="price_..." />
                  </label>
                  <label className="text-sm text-slate-600 sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Features</span>
                    <textarea className="input min-h-28 resize-y py-3" value={draft.features} onChange={(event) => handleDraftChange(plan.code, 'features', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600 sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Itens ausentes</span>
                    <textarea className="input min-h-24 resize-y py-3" value={draft.absent_features} onChange={(event) => handleDraftChange(plan.code, 'absent_features', event.target.value)} />
                  </label>
                  <label className="text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Ordem</span>
                    <input type="number" min="0" className="input" value={draft.sort_order} onChange={(event) => handleDraftChange(plan.code, 'sort_order', event.target.value)} />
                  </label>
                  <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input type="checkbox" checked={Boolean(draft.highlight)} onChange={(event) => handleDraftChange(plan.code, 'highlight', event.target.checked)} />
                      <span>Destacar plano</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input type="checkbox" checked={Boolean(draft.contact_sales)} onChange={(event) => handleDraftChange(plan.code, 'contact_sales', event.target.checked)} />
                      <span>Contato com vendas</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input type="checkbox" checked={Boolean(draft.is_active)} onChange={(event) => handleDraftChange(plan.code, 'is_active', event.target.checked)} />
                      <span>Plano ativo</span>
                    </label>
                  </div>
                </div>

                <ul className="mt-4 flex-1 space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  {plan.features.map((feature) => (
                    <li key={`${plan.code}-${feature}`} className="flex items-center gap-1.5 text-sm text-slate-600">
                      <span className="text-[color:var(--color-primary-dark)]">✓</span> {feature}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Salvar aqui atualiza o catálogo usado nas telas pública e de onboarding.
                  </p>
                  <Button size="sm" onClick={() => handleSave(plan.code)} disabled={!canSave}>
                    {isSaving ? 'Salvando...' : 'Salvar plano'}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">Nota de alinhamento</p>
        <p className="mt-2">
          Os valores exibidos e o vínculo principal de checkout agora saem do catálogo persistido. Planos pagos precisam ter Stripe price ID configurado aqui.
        </p>
      </div>
    </div>
  )
}
