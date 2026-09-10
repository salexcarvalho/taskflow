export const RESULT_ORDER = ['not_started', 'in_progress', 'passed', 'failed', 'blocked']

export const RESULT_LABELS = {
  not_started: 'Não iniciado',
  in_progress: 'Em andamento',
  passed: 'Passou',
  failed: 'Falhou',
  blocked: 'Bloqueado',
}

export const RESULT_TONES = {
  not_started: 'default',
  in_progress: 'info',
  passed: 'success',
  failed: 'danger',
  blocked: 'warning',
}

export const PRIORITY_OPTIONS = ['P0', 'P1', 'P2']

export const COVERAGE_OPTIONS = ['dedicada', 'parcial', 'nenhuma']

export const COVERAGE_TONES = {
  dedicada: 'success',
  parcial: 'warning',
  nenhuma: 'danger',
}

export function formatPercent(value) {
  return `${Math.round((value || 0) * 1000) / 10}%`
}

export function sumCounts(counts = {}) {
  return Object.values(counts).reduce((total, value) => total + value, 0)
}
