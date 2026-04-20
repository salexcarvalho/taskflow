import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as focusApi from '../api/focus'
import * as tasksApi from '../api/tasks'
import { useUI } from '../context/UIContext'
import { Badge, Button, Card, TimerDisplay } from '../components/ui'

function parseApiDate(value) {
  if (!value || typeof value !== 'string') return null

  let normalized = value.trim()

  // JS Date is not consistent with microseconds; keep milliseconds precision.
  normalized = normalized.replace(/(\.\d{3})\d+/, '$1')

  // Backend returns naive UTC datetimes; attach Z to avoid local-time drift.
  if (!/[zZ]|[+\-]\d{2}:\d{2}$/.test(normalized)) {
    normalized = `${normalized}Z`
  }

  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  return parsed
}

function calculateElapsed(activeSession) {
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

export default function FocusPage() {
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const [showTaskSelect, setShowTaskSelect] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [alertMessage, setAlertMessage] = useState('')
  const [alert30Sent, setAlert30Sent] = useState(false)
  const [alert60Sent, setAlert60Sent] = useState(false)
  const [taskAutoStarted, setTaskAutoStarted] = useState(false)
  const { preferences } = useUI()

  const selectedTaskId = Number(searchParams.get('task')) || null

  const { data: activeSession, isLoading } = useQuery({
    queryKey: ['focus', 'active'],
    queryFn: focusApi.getActiveFocusSession,
    refetchInterval: 1000,
  })

const { data: tasksData } = useQuery({
  queryKey: ['tasks', 'focus-select'],
  queryFn: () => tasksApi.getTasks({ limit: 60 }),
  enabled: showTaskSelect,
})

  const { data: allTasksData } = useQuery({
    queryKey: ['tasks', 'focus-autostart'],
    queryFn: () => tasksApi.getTasks({ limit: 100 }),
    enabled: Boolean(selectedTaskId && !activeSession),
  })

  const { data: activeTask } = useQuery({
    queryKey: ['focus', 'task', activeSession?.task_id],
    queryFn: () => tasksApi.getTask(activeSession.task_id),
    enabled: Boolean(activeSession?.task_id),
  })

  const startMutation = useMutation({
    mutationFn: focusApi.startFocusSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus', 'active'] })
      setShowTaskSelect(false)
      setAlert30Sent(false)
      setAlert60Sent(false)
    },
  })

  const pauseMutation = useMutation({
    mutationFn: focusApi.pauseFocusSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['focus', 'active'] }),
  })

  const resumeMutation = useMutation({
    mutationFn: focusApi.resumeFocusSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['focus', 'active'] }),
  })

  const finishMutation = useMutation({
    mutationFn: focusApi.finishFocusSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus', 'active'] })
      setElapsed(0)
      setAlert30Sent(false)
      setAlert60Sent(false)
      setAlertMessage('Sessão concluída com sucesso.')
    },
  })

  const cancelMutation = useMutation({
    mutationFn: focusApi.cancelFocusSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus', 'active'] })
      setElapsed(0)
      setAlert30Sent(false)
      setAlert60Sent(false)
      setAlertMessage('Sessão cancelada.')
    },
  })

  useEffect(() => {
    if (!selectedTaskId || activeSession || taskAutoStarted) return

    const taskExists = (allTasksData?.items || []).some((task) => task.id === selectedTaskId)
    if (!taskExists) return

    setTaskAutoStarted(true)
    startMutation.mutate(selectedTaskId)
  }, [selectedTaskId, activeSession, taskAutoStarted, allTasksData?.items, startMutation])

  useEffect(() => {
    if (!activeSession) {
      setElapsed(0)
      return
    }

    setElapsed(calculateElapsed(activeSession))

    const interval = setInterval(() => {
      setElapsed(calculateElapsed(activeSession))
    }, 1000)

    return () => clearInterval(interval)
  }, [activeSession])

  useEffect(() => {
    if (elapsed >= 1800 && !alert30Sent && preferences.focusAlert30Enabled) {
      setAlert30Sent(true)
      setAlertMessage('30 minutos de foco. Faça uma micro pausa de 2 minutos.')
    }

    if (elapsed >= 3600 && !alert60Sent && preferences.focusAlert60Enabled) {
      setAlert60Sent(true)
      setAlertMessage('60 minutos de foco. Levante e se mova por alguns minutos.')
    }
  }, [elapsed, alert30Sent, alert60Sent, preferences.focusAlert30Enabled, preferences.focusAlert60Enabled])

  useEffect(() => {
    if (!alertMessage) return undefined

    const timeout = window.setTimeout(() => {
      setAlertMessage('')
    }, 5000)

    return () => window.clearTimeout(timeout)
  }, [alertMessage])

  const handleSpaceShortcut = useCallback((event) => {
    if (event.key !== ' ' || !activeSession) return
    event.preventDefault()

    if (activeSession.status === 'running') {
      pauseMutation.mutate(activeSession.id)
    }

    if (activeSession.status === 'paused') {
      resumeMutation.mutate(activeSession.id)
    }
  }, [activeSession, pauseMutation, resumeMutation])

  useEffect(() => {
    window.addEventListener('keydown', handleSpaceShortcut)
    return () => window.removeEventListener('keydown', handleSpaceShortcut)
  }, [handleSpaceShortcut])

  const isRunning = activeSession?.status === 'running'
  const isPaused = activeSession?.status === 'paused'

  const selectableTasks = useMemo(() => {
    const sortByPriority = (a, b) => {
      const rank = { critical: 5, urgent: 4, high: 3, medium: 2, low: 1 }
      return (rank[b.priority] || 0) - (rank[a.priority] || 0)
    }

    const items = (tasksData?.items || []).filter((task) => ['open', 'in_progress'].includes(task.status))
    if (items.length > 0) return [...items].sort(sortByPriority)

    return (allTasksData?.items || [])
      .filter((task) => ['open', 'in_progress'].includes(task.status))
      .sort(sortByPriority)
  }, [tasksData?.items, allTasksData?.items])

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando sessão de foco...</p>
      </Card>
    )
  }

  if (!activeSession) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Card soft>
          <div className="py-16 text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--brand)]">Execução</p>
            <h1 className="mb-3 text-4xl font-heading font-bold text-[color:var(--text-primary)] sm:text-5xl">Modo Foco</h1>
            <p className="mx-auto mb-8 max-w-xl text-[color:var(--text-secondary)]">
              Tela dedicada para execução. Escolha uma tarefa e mantenha uma única prioridade por vez.
            </p>
            <Button onClick={() => setShowTaskSelect(true)} size="lg">
              Iniciar sessão
            </Button>
          </div>
        </Card>

        {showTaskSelect ? (
          <Card aria-label="Selecionar tarefa de foco">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-heading font-semibold text-[color:var(--text-primary)]">Selecione uma tarefa</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowTaskSelect(false)}>
                Fechar
              </Button>
            </div>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {selectableTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => startMutation.mutate(task.id)}
                  disabled={startMutation.isPending}
                  className="w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-3 text-left transition hover:border-[color:var(--brand)] hover:bg-[color:var(--bg-soft)]"
                >
                  <p className="font-semibold text-[color:var(--text-primary)]">{task.title}</p>
                  <p className="text-sm text-[color:var(--text-muted)]">{task.priority} - {task.status}</p>
                </button>
              ))}
              {selectableTasks.length === 0 ? (
                <p className="text-sm text-[color:var(--text-muted)]">Sem tarefas disponíveis. Crie ou mova tarefas para iniciar foco.</p>
              ) : null}
            </div>
          </Card>
        ) : null}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-sm font-semibold text-[color:var(--text-muted)] hover:text-[color:var(--text-secondary)]">← Voltar ao dashboard</Link>
        <Badge tone={isRunning ? 'success' : isPaused ? 'warning' : 'default'}>
          {isRunning ? 'Executando' : isPaused ? 'Pausado' : activeSession.status}
        </Badge>
      </div>

      <Card soft className="text-center">
        <p className="mb-3 text-sm uppercase tracking-wide text-[color:var(--text-muted)]">Tarefa atual</p>
        <h1 className="mx-auto mb-8 max-w-2xl text-balance text-3xl font-heading font-bold text-[color:var(--text-primary)] sm:text-5xl">
          {activeTask?.title || `Tarefa #${activeSession.task_id}`}
        </h1>

        <TimerDisplay seconds={elapsed} running={isRunning} />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isRunning ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => pauseMutation.mutate(activeSession.id)}
              disabled={pauseMutation.isPending}
            >
              Pausar
            </Button>
          ) : null}

          {isPaused ? (
            <Button
              type="button"
              size="lg"
              onClick={() => resumeMutation.mutate(activeSession.id)}
              disabled={resumeMutation.isPending}
            >
              Continuar
            </Button>
          ) : null}

          <Button
            type="button"
            size="lg"
            onClick={() => finishMutation.mutate(activeSession.id)}
            disabled={finishMutation.isPending}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            Concluir
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => cancelMutation.mutate(activeSession.id)}
            disabled={cancelMutation.isPending}
            className="border border-rose-200 text-rose-700 hover:bg-rose-50"
          >
            Cancelar
          </Button>
        </div>

        <p className="mt-6 text-sm text-slate-500">
          Atalho: pressione <kbd className="rounded bg-[color:var(--bg-soft)] px-2 py-1">Espaço</kbd> para pausar ou continuar.
        </p>
      </Card>

      {alertMessage ? (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {alertMessage}
        </div>
      ) : null}
    </div>
  )
}
