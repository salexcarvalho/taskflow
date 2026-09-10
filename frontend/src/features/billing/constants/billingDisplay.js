export const STATUS_COLORS = {
  Active: 'bg-emerald-100 text-emerald-700',
  'Past Due': 'bg-rose-100 text-rose-700',
  Canceled: 'bg-slate-100 text-slate-500',
  Trialing: 'bg-blue-100 text-blue-700',
}

export const STATUS_LABELS = {
  Active: 'Ativo',
  'Past Due': 'Em atraso',
  Canceled: 'Cancelado',
  Trialing: 'Em teste',
  checkout_pending: 'Checkout pendente',
}

export const DISPUTE_STATUS = {
  'ACTION REQUIRED': 'bg-rose-100 text-rose-700',
  'UNDER REVIEW': 'bg-amber-100 text-amber-700',
  WON: 'bg-emerald-100 text-emerald-700',
  LOST: 'bg-slate-100 text-slate-500',
}

export const DISPUTE_STATUS_LABELS = {
  'ACTION REQUIRED': 'Ação necessária',
  'UNDER REVIEW': 'Em análise',
  WON: 'Ganha',
  LOST: 'Perdida',
}

export const BILLING_TABS = [
  { id: 'overview', label: 'Visão Geral' },
  { id: 'subscribers', label: 'Assinantes' },
  { id: 'chargebacks', label: 'Contestações' },
]