export const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export const statusTone = {
  draft: 'bg-slate-100 text-slate-600',
  planned: 'bg-indigo-100 text-indigo-700',
  active: 'bg-sky-100 text-sky-700',
  on_hold: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-slate-200 text-slate-500',
}

export const priorityTone = {
  low: 'bg-emerald-100 text-emerald-700',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-orange-100 text-orange-700',
  critical: 'bg-rose-100 text-rose-700',
}

export const statusLabel = {
  draft: 'Rascunho',
  planned: 'Planejado',
  active: 'Ativo',
  on_hold: 'Em espera',
  completed: 'Concluído',
  archived: 'Arquivado',
}

export function getProjectProgress(project) {
  const progressBase = project.progress_percentage ?? project.progress ?? 0
  return Math.min(100, Math.max(0, Math.round(progressBase)))
}

export function getProjectClientOptions(clients, selectedClientName) {
  const clientOptions = clients.slice().sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
  const hasLegacyClient = Boolean(selectedClientName) && !clientOptions.some((client) => client.name === selectedClientName)
  return { clientOptions, hasLegacyClient }
}