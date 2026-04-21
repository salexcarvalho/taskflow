import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import * as billingApi from '../api/billing'

const PLANS = [
  {
    code: 'free',
    name: 'Free',
    monthly: 0,
    annual: 0,
    badge: null,
    color: 'border-slate-200',
    buttonLabel: 'Começar grátis',
    features: [
      '1 workspace',
      '5 membros',
      '1 GB de storage',
      'Boards básicos',
      'Até 50 tarefas',
    ],
  },
  {
    code: 'pro',
    name: 'Pro',
    monthly: 49,
    annual: 470,
    badge: '⭐ MAIS POPULAR',
    badgeColor: 'bg-[color:var(--color-primary-dark)] text-white',
    color: 'border-[color:var(--color-primary-dark)] ring-2 ring-[color:var(--color-primary-dark)]',
    buttonLabel: 'Assinar Pro',
    features: [
      '3 workspaces',
      '25 membros',
      '10 GB de storage',
      'Boards ilimitados',
      'Relatórios avançados',
      'Integrações',
    ],
  },
  {
    code: 'business',
    name: 'Business',
    monthly: 149,
    annual: 1430,
    badge: null,
    color: 'border-blue-300',
    buttonLabel: 'Assinar Business',
    features: [
      '10 workspaces',
      '100 membros',
      '50 GB de storage',
      'RBAC avançado',
      'Acesso à API',
      'SSO / SAML',
      'Suporte prioritário',
    ],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    monthly: null,
    annual: null,
    badge: null,
    color: 'border-purple-300',
    buttonLabel: 'Falar com vendas',
    features: [
      'Workspaces ilimitados',
      'Membros ilimitados',
      'Storage ilimitado',
      'SLA dedicado',
      'Onboarding customizado',
      'Contrato enterprise',
      'Suporte 24/7',
    ],
  },
]

function PriceDisplay({ plan, annual }) {
  if (plan.monthly === null) {
    return <p className="mt-2 text-3xl font-heading font-bold text-slate-900">Sob consulta</p>
  }
  if (plan.monthly === 0) {
    return <p className="mt-2 text-3xl font-heading font-bold text-slate-900">Grátis</p>
  }
  if (annual) {
    const monthlyFromAnnual = Math.round(plan.annual / 12)
    const discount = Math.round(100 - (plan.annual / (plan.monthly * 12)) * 100)
    return (
      <>
        <p className="mt-2 text-3xl font-heading font-bold text-slate-900">
          R$ {monthlyFromAnnual}<span className="text-base font-medium text-slate-500">/mês</span>
        </p>
        <p className="text-xs text-slate-500">Cobrado R$ {plan.annual}/ano — {discount}% off</p>
      </>
    )
  }
  return (
    <>
      <p className="mt-2 text-3xl font-heading font-bold text-slate-900">
        R$ {plan.monthly}<span className="text-base font-medium text-slate-500">/mês</span>
      </p>
      <p className="text-xs text-slate-500">Cobrado mensalmente</p>
    </>
  )
}

export default function OnboardingPlansPage() {
  const [annual, setAnnual] = useState(false)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isNew = searchParams.get('new') === '1'
  const { activeWorkspaceId } = useAuth()

  const checkoutMutation = useMutation({
    mutationFn: ({ planCode }) =>
      billingApi.createCheckoutSession({
        workspace_id: activeWorkspaceId,
        plan_code: planCode,
        billing_cycle: annual ? 'annual' : 'monthly',
        success_url: `${window.location.origin}/?checkout=success`,
        cancel_url: `${window.location.origin}/onboarding/plans`,
      }),
    onSuccess: (data) => {
      if (data?.checkout_url) window.location.href = data.checkout_url
      else navigate('/dashboard')
    },
    onError: () => navigate('/dashboard'),
  })

  const handleSelect = (plan) => {
    if (plan.code === 'free') {
      navigate('/dashboard')
      return
    }
    if (plan.code === 'enterprise') {
      window.open('mailto:vendas@taskflow.com?subject=Enterprise%20Plan', '_blank', 'noopener,noreferrer')
      return
    }
    checkoutMutation.mutate({ planCode: plan.code })
  }

  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg-base)]">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)] px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="text-xl font-heading font-bold text-slate-900">TaskFlow</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">Ecosystem v2.4</span>
        </div>
        {!isNew && (
          <button type="button" onClick={() => navigate('/dashboard')} className="text-sm font-semibold text-[color:var(--color-primary-dark)] hover:underline">
            Ir para o app →
          </button>
        )}
      </header>

      {/* Hero */}
      <div className="mx-auto mt-12 max-w-2xl px-4 text-center">
        {isNew && (
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[color:var(--color-primary-dark)]">Bem-vindo ao TaskFlow!</p>
        )}
        <h1 className="text-4xl font-heading font-bold text-slate-900">Escolha seu plano</h1>
        <p className="mt-3 text-slate-500">Comece gratuitamente ou escolha um plano para desbloquear tudo.</p>

        {/* Toggle anual/mensal */}
        <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${!annual ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Mensal
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${annual ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Anual <span className="ml-1 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">-20%</span>
          </button>
        </div>
      </div>

      {/* Cards */}
      <div className="mx-auto mt-10 w-full max-w-6xl px-4 pb-16">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => (
            <div
              key={plan.code}
              className={`relative flex flex-col rounded-xl border-2 bg-[color:var(--bg-surface)] p-6 shadow-sm transition-shadow hover:shadow-md ${plan.color}`}
            >
              {plan.badge && (
                <span className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap ${plan.badgeColor}`}>
                  {plan.badge}
                </span>
              )}
              <h2 className="text-lg font-heading font-bold text-slate-900">{plan.name}</h2>
              <PriceDisplay plan={plan} annual={annual} />

              <ul className="mt-5 flex-1 space-y-2">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-slate-600">
                    <span className="mt-0.5 shrink-0 text-[color:var(--color-primary-dark)]">✓</span>
                    {f}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={checkoutMutation.isPending}
                onClick={() => handleSelect(plan)}
                className={`mt-6 w-full rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                  plan.code === 'pro'
                    ? 'bg-[color:var(--color-primary-dark)] text-white hover:opacity-90'
                    : 'border border-[color:var(--border)] bg-[color:var(--bg-surface)] text-slate-700 hover:bg-[color:var(--bg-soft)]'
                }`}
              >
                {checkoutMutation.isPending && plan.code !== 'free' && plan.code !== 'enterprise'
                  ? 'Processando...'
                  : plan.buttonLabel}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">
          Pagamentos processados de forma segura via Stripe. Cancele a qualquer momento.
        </p>
      </div>

      {/* Footer */}
      <footer className="border-t border-[color:var(--border)] bg-[color:var(--bg-surface)] py-4 text-center text-xs text-slate-400">
        <span className="mr-4 cursor-pointer hover:underline">POLÍTICA DE PRIVACIDADE</span>
        <span className="mr-4">•</span>
        <span className="mr-4 cursor-pointer hover:underline">TERMOS DE SERVIÇO</span>
        <span className="mr-4">•</span>
        <span>© {new Date().getFullYear()} TASKFLOW</span>
      </footer>
    </div>
  )
}
