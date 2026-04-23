import { useQuery } from '@tanstack/react-query'
import * as billingApi from '../api/billing'
import { Card } from '../components/ui'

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
    is_active: true,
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
    is_active: true,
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
    is_active: true,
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
    is_active: false,
  },
}

const PLAN_HIGHLIGHTS = {
  free: { color: 'bg-slate-100 text-slate-600', badge: 'FREE' },
  pro: { color: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]', badge: 'PRO ⭐' },
  business: { color: 'bg-blue-100 text-blue-700', badge: 'BUSINESS' },
  enterprise: { color: 'bg-purple-100 text-purple-700', badge: 'ENTERPRISE' },
}

const getPlanDefinition = (code) => {
  return PLAN_DEFINITIONS[code] || {
    code,
    name: code?.toString().toUpperCase() || 'Plano desconhecido',
    monthly_price_brl: null,
    annual_price_brl: null,
    max_workspaces: null,
    max_members: null,
    storage_gb: null,
    features: ['Plano disponível no backend, mas sem metadados na interface'],
    is_active: true,
  }
}

export default function AdminPlansPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['billing', 'admin-plans'],
    queryFn: billingApi.getPlans,
  })

  const planCodes = Array.isArray(data)
    ? data
    : Array.isArray(data?.plans)
    ? data.plans
    : []

  const plans = planCodes.length > 0
    ? planCodes.map((code) => getPlanDefinition(code))
    : Object.values(PLAN_DEFINITIONS)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Planos de Assinatura</h1>
        <p className="mt-1 text-slate-500">
          Visualize os planos suportados pela API de faturamento. A criação e edição de planos não estão expostas por esta interface.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando planos...</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const hl = PLAN_HIGHLIGHTS[plan.code] || PLAN_HIGHLIGHTS.free
            const featureList = Array.isArray(plan.features)
              ? plan.features
              : typeof plan.features === 'string'
              ? plan.features.split('\n').filter(Boolean)
              : []
            const annualDiscount = plan.monthly_price_brl && plan.annual_price_brl
              ? Math.round(100 - (plan.annual_price_brl / (plan.monthly_price_brl * 12)) * 100)
              : null

            return (
              <Card key={plan.code} className="flex flex-col">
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
                {annualDiscount !== null ? (
                  <p className="text-xs text-slate-500">ou R$ {plan.annual_price_brl}/ano (-{annualDiscount}%)</p>
                ) : null}
                <div className="mt-4 space-y-1 text-sm text-slate-600">
                  <p>{plan.max_workspaces != null ? `${plan.max_workspaces} workspaces` : 'Workspaces ilimitados'}</p>
                  <p>{plan.max_members != null ? `${plan.max_members} membros` : 'Membros ilimitados'}</p>
                  <p>{plan.storage_gb != null ? `${plan.storage_gb} GB de storage` : 'Storage ilimitado'}</p>
                </div>
                <ul className="mt-3 flex-1 space-y-1.5">
                  {featureList.map((f, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-sm text-slate-600">
                      <span className="text-[color:var(--color-primary-dark)]">✓</span> {f}
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">Nota de alinhamento</p>
        <p className="mt-2">
          O backend de faturamento fornece apenas listagem de planos e integração com Stripe/checkout. As definições de plano exibidas aqui são derivadas do catálogo de planos suportado pelo sistema e não podem ser editadas diretamente nesta página.
        </p>
      </div>

    </div>
  )
}
