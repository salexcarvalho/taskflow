export const ROLE_LABELS = {
  owner: 'Proprietário',
  admin: 'Administrador',
  manager: 'Gerente',
  member: 'Membro',
  guest: 'Convidado',
}

export const ROLE_COLORS = {
  owner: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)] ring-1 ring-[color:var(--color-primary-dark)]/20',
  admin: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)] ring-1 ring-[color:var(--color-primary-dark)]/20',
  manager: 'bg-blue-100 text-blue-700 ring-1 ring-blue-200',
  member: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  guest: 'bg-amber-100 text-amber-700 ring-1 ring-amber-200',
}

export const STATUS_CONFIG = {
  active: { label: 'Ativo', dot: 'bg-emerald-500', text: 'text-emerald-600' },
  inactive: { label: 'Inativo', dot: 'bg-slate-400', text: 'text-slate-400' },
  suspended: { label: 'Suspenso', dot: 'bg-rose-500', text: 'text-rose-500' },
  pending: { label: 'Pendente', dot: 'bg-amber-400', text: 'text-amber-600' },
  removed: { label: 'Removido', dot: 'bg-slate-300', text: 'text-slate-400' },
}

export const AVATAR_COLORS = [
  'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]',
  'bg-purple-100 text-purple-700',
  'bg-blue-100 text-blue-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
]

export const TEAM_STAT_CARDS = [
  { label: 'Membros totais', key: 'totalMembers', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
  { label: 'Membros ativos', key: 'activeMembers', icon: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3', accent: true },
  { label: 'Convites pendentes', key: 'pendingInvites', icon: 'M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z' },
]

export const FILTERABLE_ROLES = ['admin', 'manager', 'member', 'guest']