import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useBrand } from '../context/BrandContext'
import * as billingApi from '../api/billing'
import { normalizePlanCatalog } from '../lib/planCatalog'
import { SALES_EMAIL, formatSystemVersion, mailto } from '../lib/branding'
import OnboardingPlanCard from '../features/billing/components/OnboardingPlanCard'
import CookiePreferencesLink from '../components/consent/CookiePreferencesLink'

export default function OnboardingPlansPage() {
  const [feedback, setFeedback] = useState('')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isNew = searchParams.get('new') === '1'
  const { activeWorkspaceId, completeBootstrapOnboarding } = useAuth()
  const brand = useBrand()
  const hasActiveWorkspace = Boolean(activeWorkspaceId)
  const browserLocation = globalThis.location
  const appOrigin = browserLocation?.origin || ''
  const systemName = brand.systemName
  const systemVersion = brand.systemVersion
  const logo = brand.logoUrl

  const plansQuery = useQuery({
    queryKey: ['billing', 'onboarding-plans'],
    queryFn: billingApi.getPlans,
  })

  const plans = useMemo(() => normalizePlanCatalog(plansQuery.data), [plansQuery.data])

  const checkoutMutation = useMutation({
    mutationFn: ({ planCode }) =>
      billingApi.createCheckoutSession({
        workspace_id: activeWorkspaceId,
        plan_code: planCode,
        success_url: `${appOrigin}/billing?checkout=success`,
        cancel_url: `${appOrigin}/onboarding/plans`,
      }),
    onSuccess: (data) => {
      if (data?.checkout_url && browserLocation) browserLocation.href = data.checkout_url
      else navigate('/dashboard')
    },
    onError: (err) => {
      setFeedback(err?.response?.data?.detail || 'Falha ao iniciar checkout. Tente novamente.')
    },
  })

  const handleSelect = (plan) => {
    setFeedback('')

    if (plan.code === 'free') {
      completeBootstrapOnboarding()
      navigate('/dashboard')
      return
    }

    if (plan.contact_sales || plan.monthly_price_brl == null) {
      completeBootstrapOnboarding()
      globalThis.open?.(mailto(SALES_EMAIL, `Plano Enterprise ${systemName}`), '_blank', 'noopener,noreferrer')
      navigate('/dashboard')
      return
    }

    if (!activeWorkspaceId) {
      setFeedback('Nenhum workspace ativo encontrado. Atualize a página ou retorne ao dashboard para selecionar um workspace.')
      return
    }

    completeBootstrapOnboarding()
    checkoutMutation.mutate({ planCode: plan.code })
  }

  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--bg-base)]">
      {/* Header */}
      <header className="glass flex items-center justify-between border-b border-[color:var(--border)] px-6 py-4">
        <div className="flex items-center gap-2">
          {logo ? (
            <img src={logo} alt={systemName} className="h-9 max-w-[10rem] object-contain" />
          ) : (
            <span className="text-xl font-heading font-bold text-slate-900">{systemName}</span>
          )}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Ecosystem {formatSystemVersion(systemVersion)}
          </span>
        </div>
        {!isNew && (
          <button type="button" onClick={() => navigate('/dashboard')} className="text-sm font-semibold text-[color:var(--color-primary-dark)] hover:underline">
            Ir para o app →
          </button>
        )}
      </header>

      {/* Hero */}
      <div className="mx-auto mt-10 w-full max-w-4xl px-4">
        <div className="page-hero card text-center">
          {isNew && (
            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[color:var(--color-primary-dark)]">Bem-vindo ao {systemName}!</p>
          )}
          <h1 className="text-4xl font-heading font-bold text-slate-900">Escolha seu plano</h1>
          <p className="mt-3 text-slate-500">Comece gratuitamente ou escolha um plano para desbloquear tudo.</p>
          <p className="mt-2 text-xs text-slate-400">Planos carregados diretamente da API de cobrança.</p>
          {isNew ? (
            <button
              type="button"
              onClick={() => {
                completeBootstrapOnboarding()
                navigate('/dashboard')
              }}
              className="mt-4 text-sm font-semibold text-[color:var(--color-primary-dark)] hover:underline"
            >
              Continuar e configurar depois
            </button>
          ) : null}
        </div>
      </div>

      {/* Cards */}
      <div className="mx-auto mt-8 w-full max-w-6xl px-4 pb-16">
        {feedback ? (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {feedback}
          </div>
        ) : null}

        {plansQuery.isError ? (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Não foi possível carregar os planos ({plansQuery.error?.response?.data?.detail || plansQuery.error?.message || 'erro desconhecido'}).
          </div>
        ) : null}

        {plansQuery.isLoading ? (
          <p className="text-center text-sm text-slate-500">Carregando planos...</p>
        ) : null}

        {!plansQuery.isLoading && !plansQuery.isError && plans.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Nenhum plano disponível no catálogo atual.
          </div>
        ) : null}

        {!plansQuery.isLoading && !plansQuery.isError && plans.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((plan) => (
              <OnboardingPlanCard
                key={plan.code}
                checkoutPending={checkoutMutation.isPending}
                disabled={checkoutMutation.isPending || (!activeWorkspaceId && plan.code !== 'free' && !plan.contact_sales)}
                onSelect={handleSelect}
                plan={plan}
              />
            ))}
          </div>
        ) : null}

        <p className="mt-8 text-center text-xs text-slate-400">
          Pagamentos processados de forma segura via Stripe. Cancele a qualquer momento.
        </p>

        {hasActiveWorkspace ? null : (
          <p className="mt-2 text-center text-xs text-amber-600">
            Nenhum workspace ativo detectado. Planos pagos ficarão disponíveis após seleção/criação de workspace.
          </p>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-[color:var(--border)] bg-[color:var(--bg-surface)] py-4 text-center text-xs text-slate-400">
        <span className="mr-4 cursor-pointer hover:underline">POLÍTICA DE PRIVACIDADE</span>
        <span className="mr-4">•</span>
        <span className="mr-4 cursor-pointer hover:underline">TERMOS DE SERVIÇO</span>
        <span className="mr-4">•</span>
        <CookiePreferencesLink className="mr-4 cursor-pointer" />
        <span className="mr-4">•</span>
        <span>© {new Date().getFullYear()} {systemName.toUpperCase()}</span>
      </footer>
    </div>
  )
}
