export const planDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export const statusTone = {
  draft: 'bg-slate-100 text-slate-600',
  active: 'bg-sky-100 text-sky-700',
  completed: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-slate-200 text-slate-500',
}

export const statusLabel = {
  draft: 'Rascunho',
  active: 'Ativo',
  completed: 'Concluído',
  archived: 'Arquivado',
}