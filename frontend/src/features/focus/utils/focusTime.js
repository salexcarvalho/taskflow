export function parseApiDate(value) {
  if (!value || typeof value !== 'string') return null

  let normalized = value.trim()
  normalized = normalized.replace(/(\.\d{3})\d+/, '$1')

  if (!/[zZ]|[+-]\d{2}:\d{2}$/.test(normalized)) {
    normalized = `${normalized}Z`
  }

  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) return null

  return parsed
}

export function calculateElapsed(activeSession) {
  if (!activeSession) return 0
  let total = activeSession.total_elapsed_seconds || 0

  if (activeSession.status === 'running') {
    const start = parseApiDate(activeSession.started_at) || parseApiDate(activeSession.resumed_at)
    if (!start) return total
    const now = new Date()
    total += Math.max(0, Math.floor((now.getTime() - start.getTime()) / 1000))
  }

  return total
}

export function getFocusSuggestion({ activeSession, aiPriorities, elapsed }) {
  if (!activeSession) return null

  if (elapsed >= 3600) {
    return {
      title: 'Hora de pausar e resetar energia',
      message: 'Você completou 1h contínua. Faça uma pausa curta e volte com foco melhor.',
    }
  }

  if (elapsed >= 2400) {
    return {
      title: 'Quebre o trabalho em micro-passos',
      message: 'Você está há bastante tempo na mesma tarefa. Divida em 2-3 subtarefas para ganhar tração.',
    }
  }

  const topAiSuggestion = aiPriorities?.[0]
  if (topAiSuggestion?.reason) {
    return {
      title: topAiSuggestion.title || 'Próximo melhor passo sugerido pela IA',
      message: topAiSuggestion.reason,
    }
  }

  return {
    title: 'Continue no ritmo',
    message: 'Mantenha este bloco sem trocar de contexto para maximizar throughput.',
  }
}