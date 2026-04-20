export const priorityLabels = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  urgent: 'Urgente',
  critical: 'Crítica',
}

export const priorityTone = {
  low: 'priority-low',
  medium: 'priority-medium',
  high: 'priority-high',
  urgent: 'priority-urgent',
  critical: 'priority-critical',
}

export const statusLabels = {
  backlog: 'Backlog',
  planned: 'Planejada',
  open: 'Aberta',
  in_progress: 'Em andamento',
  review: 'Em revisão',
  blocked: 'Bloqueada',
  done: 'Concluída',
  canceled: 'Cancelada',
  cancelled: 'Cancelada',
}

export const statusTone = {
  backlog: 'text-[color:var(--text-secondary)]',
  planned: 'text-[color:var(--color-info)]',
  open: 'text-[color:var(--text-secondary)]',
  in_progress: 'text-[color:var(--color-info)]',
  review: 'text-[color:var(--color-warning)]',
  blocked: 'text-[color:var(--color-danger)]',
  done: 'text-[color:var(--color-success)]',
  canceled: 'text-[color:var(--text-muted)]',
  cancelled: 'text-[color:var(--text-muted)]',
}

export const taskStatusOptions = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'planned', label: 'Planejada' },
  { value: 'open', label: 'Aberta' },
  { value: 'in_progress', label: 'Em andamento' },
  { value: 'blocked', label: 'Bloqueada' },
  { value: 'review', label: 'Em revisão' },
  { value: 'done', label: 'Concluída' },
  { value: 'canceled', label: 'Cancelada' },
  { value: 'cancelled', label: 'Cancelada (legado)' },
]

export const executableTaskStatuses = ['backlog', 'planned', 'open', 'in_progress']
