import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import * as billingApi from '../../../api/billing'
import { Button, Card } from '../../../components/ui'
import { STATUS_LABELS } from '../constants/billingDisplay'
import StatCard from './StatCard'

export default function OverviewTab({ workspaceId, canManageBilling }) {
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