import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as billingApi from '../api/billing'
import { Button, Card } from '../components/ui'

const PLAN_DEFINITIONS = {
  free: {
    code: 'free',
    name: 'Free',
    monthly_price_brl: 0,
    annual_price_brl: 0,
    max_workspaces: 1,
    max_members: 5,
    storage_gb: 1,
    features: ['1 workspace', '5 membros', '1 GB de storage', 'Boards básicos'],
  },
  pro: {
    code: 'pro',
    name: 'Pro',
    monthly_price_brl: 49,
    annual_price_brl: 470,
    max_workspaces: 3,
    max_members: 25,
    storage_gb: 10,
    features: ['3 workspaces', '25 membros', '10 GB de storage', 'Boards ilimitados', 'Relatórios avançados', 'Integrações'],
  },
  business: {
    code: 'business',
    name: 'Business',
    monthly_price_brl: 149,
    annual_price_brl: 1430,
    max_workspaces: 10,
    max_members: 100,
    storage_gb: 50,
    features: ['10 workspaces', '100 membros', '50 GB de storage', 'RBAC avançado', 'Acesso à API', 'SSO / SAML', 'Suporte prioritário'],
  },
  enterprise: {
    code: 'enterprise',
    name: 'Enterprise',
    monthly_price_brl: null,
    annual_price_brl: null,
    max_workspaces: null,
    max_members: null,
    storage_gb: null,
    features: ['Workspaces ilimitados', 'Membros ilimitados', 'Storage ilimitado', 'SLA dedicado', 'Onboarding customizado', 'Contrato enterprise', 'Suporte 24/7'],
  },
}

const PLAN_HIGHLIGHTS = {
  free: { color: 'bg-slate-100 text-slate-600', badge: 'FREE' },
  pro: { color: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]', badge: 'PRO ⭐' },
  business: { color: 'bg-blue-100 text-blue-700', badge: 'BUSINESS' },
  enterprise: { color: 'bg-purple-100 text-purple-700', badge: 'ENTERPRISE' },
}

const normalizePlanCodes = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.plans)) return payload.plans
  return []
}

const getPlanDefinition = (code) => {
  const normalizedCode = String(code || '').toLowerCase()
  const knownPlan = PLAN_DEFINITIONS[normalizedCode]

  if (knownPlan) return knownPlan

  return {
    code,
    name: code?.toString().toUpperCase() || 'Plano desconhecido',
    monthly_price_brl: null,
    annual_price_brl: null,
    max_workspaces: null,
    max_members: null,
    storage_gb: null,
    features: ['Plano retornado pela API sem metadados de apresentação definidos na UI'],
  }
}

export default function AdminPlansPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['billing', 'admin-plans'],
    queryFn: billingApi.getPlans,
  })

  const planCodes = useMemo(() => normalizePlanCodes(data), [data])
  const plans = useMemo(() => planCodes.map((code) => getPlanDefinition(code)), [planCodes])

  const unknownPlansCount = plans.filter(
    (plan) => !PLAN_DEFINITIONS[String(plan.code || '').toLowerCase()]
  ).length

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Planos de Assinatura</h1>
          <p className="mt-1 text-slate-500">
            Catálogo administrativo em modo leitura, sincronizado com os planos retornados por GET /billing/plans.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Atualizando...' : 'Atualizar catálogo'}
        </Button>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Planos na API</p>
          <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{planCodes.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Planos conhecidos na UI</p>
          <p className="mt-1 text-2xl font-heading font-bold text-slate-900">
            {planCodes.length - unknownPlansCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Planos sem metadados</p>
          <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{unknownPlansCount}</p>
        </Card>
      </div>

      {isError ? (
        <Card className="border border-rose-200 bg-rose-50 p-4">
          <p className="text-sm font-semibold text-rose-700">Não foi possível carregar o catálogo de planos.</p>
          <p className="mt-1 text-sm text-rose-700/90">
            {error?.response?.data?.detail || error?.message || 'Erro inesperado ao consultar /billing/plans.'}
          </p>
        </Card>
      ) : null}

      {isLoading ? <p className="text-sm text-slate-500">Carregando planos...</p> : null}

      {!isLoading && !isError && planCodes.length === 0 ? (
        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-900">Nenhum plano retornado pela API.</p>
          <p className="mt-1 text-sm text-slate-500">
            Verifique a configuração de billing no backend para garantir que o endpoint /billing/plans esteja retornando itens.
          </p>
        </Card>
      ) : null}

      {!isLoading && !isError && plans.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const hl = PLAN_HIGHLIGHTS[String(plan.code || '').toLowerCase()] || PLAN_HIGHLIGHTS.free
            const featureList = Array.isArray(plan.features)
              ? plan.features
              : typeof plan.features === 'string'
              ? plan.features.split('\n').filter(Boolean)
              : []

            const annualDiscount =
              plan.monthly_price_brl && plan.annual_price_brl
                ? Math.round(100 - (plan.annual_price_brl / (plan.monthly_price_brl * 12)) * 100)
                : null

            return (
              <Card key={plan.code} className="flex flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${hl.color}`}>
                    {hl.badge || plan.name.toUpperCase()}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                    Disponível
                  </span>
                </div>

                <h3 className="text-xl font-heading font-bold text-slate-900">{plan.name}</h3>

                <p className="mt-1 text-2xl font-heading font-bold text-slate-900">
                  {plan.monthly_price_brl == null
                    ? 'Sob consulta'
                    : plan.monthly_price_brl === 0
                    ? 'Grátis'
                    : `R$ ${plan.monthly_price_brl}/mês`}
                </p>

                {annualDiscount !== null ? (
                  <p className="text-xs text-slate-500">ou R$ {plan.annual_price_brl}/ano (-{annualDiscount}%)</p>
                ) : null}

                <div className="mt-4 space-y-1 text-sm text-slate-600">
                  <p>{plan.max_workspaces != null ? `${plan.max_workspaces} workspaces` : 'Workspaces ilimitados'}</p>
                  <p>{plan.max_members != null ? `${plan.max_members} membros` : 'Membros ilimitados'}</p>
                  <p>{plan.storage_gb != null ? `${plan.storage_gb} GB de storage` : 'Storage ilimitado'}</p>
                </div>

                <ul className="mt-3 flex-1 space-y-1.5">
                  {featureList.map((feature, index) => (
                    <li key={index} className="flex items-center gap-1.5 text-sm text-slate-600">
                      <span className="text-[color:var(--color-primary-dark)]">✓</span> {feature}
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">Nota de alinhamento</p>
        <p className="mt-2">
          Esta página não faz criação, atualização ou remoção de planos. O backend de faturamento expõe nesta versão apenas listagem de planos e fluxos Stripe (checkout/portal/sync).
        </p>
      </div>
    </div>
  )
}
