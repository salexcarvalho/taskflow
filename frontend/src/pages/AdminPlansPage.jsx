import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as billingApi from '../api/billing'
import { buildPlanDraft, buildPlanUpdatePayload, normalizePlanCatalog } from '../lib/planCatalog'
import { Button, Card } from '../components/ui'
import AdminPlanCard from '../features/billing/components/AdminPlanCard'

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
          {plans.map((plan) => (
            <AdminPlanCard
              key={plan.code}
              draft={drafts[plan.code] || buildPlanDraft(plan)}
              isSaving={updatePlanMutation.isPending && updatePlanMutation.variables?.planCode === plan.code}
              onDraftChange={handleDraftChange}
              onSave={handleSave}
              plan={plan}
            />
          ))}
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
