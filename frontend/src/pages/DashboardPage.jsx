import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as tasksApi from '../api/tasks'
import * as dashboardApi from '../api/dashboard'
import * as focusApi from '../api/focus'
import * as aiApi from '../api/ai'
import { Card, StatCard, Badge, Button, PlayIcon } from '../components/ui'
import { priorityTone } from '../constants/taskMeta'

const shortDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
})

function sumFocusSecondsToday(sessions = []) {
  const today = new Date()
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return sessions
    .filter((session) => session.status === 'completed' && session.ended_at)
    .filter((session) => new Date(session.ended_at) >= dayStart)
    .reduce((acc, session) => acc + (session.total_elapsed_seconds || 0), 0)
}

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

export default function DashboardPage() {
  const { user, activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const { data: taskListData } = useQuery({
    queryKey: ['tasks', { view: 'dashboard', workspaceId: activeWorkspaceId }],
    queryFn: () => tasksApi.getTasks({ workspace_id: activeWorkspaceId, limit: 120 }),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: dashboardData } = useQuery({
    queryKey: ['dashboard', activeWorkspaceId],
    queryFn: () => dashboardApi.getDashboard(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: activeFocusSession } = useQuery({
    queryKey: ['focus', 'active'],
    queryFn: focusApi.getActiveFocusSession,
  })

  const { data: focusHistory } = useQuery({
    queryKey: ['focus', 'history', 'dashboard'],
    queryFn: () => focusApi.getFocusSessions({ limit: 100 }),
  })

  const { data: aiPriorities = [] } = useQuery({
    queryKey: ['ai', 'priorities', activeWorkspaceId, user?.id],
    queryFn: () => aiApi.getTodayPriorities(activeWorkspaceId, user?.id),
    enabled: Boolean(activeWorkspaceId && user?.id),
  })

  const { data: aiStuckTasks = [] } = useQuery({
    queryKey: ['ai', 'stuck', activeWorkspaceId],
    queryFn: () => aiApi.getStuckTasks(activeWorkspaceId, 7),
    enabled: Boolean(activeWorkspaceId),
  })

  const tasks = taskListData?.items || []

  const dashboardMetrics = dashboardData?.metrics || {
    open: 0,
    in_progress: 0,
    overdue: 0,
    done_this_week: 0,
  }

  const todayDate = new Date()
  const todayDateString = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(
    todayDate.getDate()
  ).padStart(2, '0')}`

  const tasksToday = useMemo(() => {
    return tasks
      .filter((task) => task.due_date && String(task.due_date).slice(0, 10) === todayDateString)
      .filter((task) => !['done', 'canceled', 'cancelled'].includes(task.status))
      .slice(0, 6)
  }, [tasks, todayDateString])

  const focusSecondsToday = dashboardData?.focus_today_seconds ?? sumFocusSecondsToday(focusHistory?.items || [])
  const runningTasks = dashboardData?.running_tasks || []
  const overdueTasks = dashboardData?.overdue_tasks || []
  const totalActiveTasks = dashboardMetrics.open + dashboardMetrics.in_progress
  const progressPercent = totalActiveTasks + dashboardMetrics.done_this_week > 0
    ? Math.round((dashboardMetrics.done_this_week / (totalActiveTasks + dashboardMetrics.done_this_week)) * 100)
    : 0

  const topAiSuggestion = aiPriorities[0]

  return (
    <div className="space-y-6">
      <Card
        className="page-hero page-hero-tight dashboard-hero relative overflow-hidden border-transparent bg-gradient-to-r from-[color:var(--color-primary-dark)] via-[color:var(--color-primary)] to-[#2f7a7a] text-white"
        style={{
          background: 'linear-gradient(110deg, var(--color-primary-dark) 0%, var(--color-primary) 55%, #2f7a7a 100%)',
        }}
      >
        <div className="hero-decoration pointer-events-none absolute right-0 top-0 h-36 w-36 rounded-full bg-white/20 blur-2xl" aria-hidden="true" />
        <div className="hero-decoration pointer-events-none absolute bottom-0 left-0 h-24 w-24 rounded-full bg-white/10 blur-xl" aria-hidden="true" />

        <div className="relative max-w-3xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">Resumo da execução</p>
          <h1 className="text-3xl font-heading font-bold text-white">Painel de Controle</h1>
          <p className="max-w-2xl text-cyan-50/95">
            Priorize o que move resultado hoje: tarefas de prazo curto, foco contínuo e ações orientadas pela IA.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button as={Link} to="/tasks" className="bg-white text-[color:var(--color-primary-dark)] hover:bg-white/90">Ir para tarefas</Button>
            <Button as={Link} to="/focus" variant="secondary" className="border-white/30 bg-white/20 text-white hover:bg-white/30">
              Entrar em modo foco
            </Button>
            <Button
              as={Link}
              to="/reports"
              variant="ghost"
              className="border border-white/35 hover:bg-white/20"
              style={{ color: '#eefcfb' }}
            >
              Ver relatórios
            </Button>
          </div>
        </div>
      </Card>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Métricas principais">
        <StatCard label="Hoje" value={dashboardMetrics.due_today ?? tasksToday.length} hint="tarefas com prazo hoje" />
        <StatCard label="Em execução" value={dashboardMetrics.in_progress} hint={activeFocusSession ? 'sessão de foco ativa' : 'tarefas em andamento'} tone="info" />
        <StatCard label="Tempo focado" value={formatDuration(focusSecondsToday)} hint="total de hoje" tone="success" />
        <StatCard label="Atrasadas" value={dashboardMetrics.overdue} hint="precisam de ação" tone="danger" />
        <StatCard label="Em progresso" value={dashboardMetrics.in_progress} hint="em andamento" tone="warning" />
        <StatCard label="Progresso" value={`${progressPercent}%`} hint="conclusão semanal" />
      </section>

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="h-fit">
          <header className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-heading font-semibold text-[color:var(--text-primary)]">Tarefas de hoje</h2>
            <Link to="/tasks" className="text-sm font-semibold text-[color:var(--brand)] hover:text-[color:var(--brand-strong)]">Ver todas</Link>
          </header>

          {tasksToday.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[color:var(--border)] px-3 py-4 text-sm text-[color:var(--text-muted)]">
              Sem tarefas de hoje no momento.
            </p>
          ) : (
            <div className="space-y-2">
              {tasksToday.map((task) => (
                <article key={task.id} className="interactive-lift rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[color:var(--text-primary)]">{task.title}</p>
                      <p className="text-xs text-[color:var(--text-muted)]">
                        Prazo {task.due_date ? shortDateFormatter.format(new Date(task.due_date)) : '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={priorityTone[task.priority] || priorityTone.medium}>{task.priority}</Badge>
                      <button
                        type="button"
                        onClick={() => toggleFavorite({
                          id: task.id,
                          type: 'task',
                          label: task.title,
                          path: '/tasks',
                        })}
                        className="text-lg text-slate-300 hover:text-amber-500"
                        aria-label="Favoritar tarefa"
                      >
                        {isFavorite('task', task.id) ? '★' : '☆'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Card>

        <Card className="h-fit">
          <header className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-heading font-semibold text-slate-900">Sugestão da IA</h2>
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">OpenRouter</span>
          </header>

          {topAiSuggestion ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">Faça isso agora para destravar o dia:</p>
              <article className="rounded-xl border border-cyan-200 bg-[color:var(--bg-elevated)] p-3">
                <p className="font-semibold text-slate-900">{topAiSuggestion.title}</p>
                <p className="mt-1 text-sm text-slate-600">{topAiSuggestion.reason}</p>
                <p className="mt-2 text-xs text-cyan-700">Score {topAiSuggestion.priority_score?.toFixed?.(2) ?? topAiSuggestion.priority_score}</p>
              </article>
              <Button
                as={Link}
                to="/focus"
                variant="primary"
                size="sm"
                className="h-10 w-10 p-0"
                startIcon={PlayIcon}
                aria-label="Iniciar sessão de foco"
              />
            </div>
          ) : (
            <p className="text-sm text-slate-500">IA indisponível ou sem dados suficientes no workspace.</p>
          )}

          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tarefas travadas</p>
            {aiStuckTasks.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma tarefa travada detectada.</p>
            ) : (
              <ul className="space-y-2 text-sm text-slate-600">
                {aiStuckTasks.slice(0, 3).map((task) => (
                  <li key={task.task_id} className="rounded-lg border border-amber-200 bg-[color:var(--bg-elevated)] px-3 py-2">
                    <p className="font-semibold text-slate-900">{task.title}</p>
                    <p>{task.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </section>

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Card className="h-fit">
          <header className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-heading font-semibold text-[color:var(--text-primary)]">Em execução agora</h2>
            <Link to="/tasks" className="text-sm font-semibold text-[color:var(--brand)] hover:text-[color:var(--brand-strong)]">Abrir tarefas</Link>
          </header>
          <div className="space-y-2">
            {runningTasks.slice(0, 4).map((task) => (
              <Link
                key={task.id}
                to="/tasks"
                className="interactive-lift flex items-center gap-3 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-3 hover:bg-[color:var(--bg-soft)]"
              >
                <span className="h-8 w-2 rounded-full bg-[color:var(--brand)]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[color:var(--text-primary)]">{task.title}</p>
                  <p className="text-xs text-[color:var(--text-muted)]">Em progresso</p>
                </div>
                <Badge className={priorityTone[task.priority] || priorityTone.medium}>{task.priority}</Badge>
              </Link>
            ))}
            {runningTasks.length === 0 ? <p className="text-sm text-[color:var(--text-muted)]">Nenhuma tarefa em execução.</p> : null}
          </div>
        </Card>

        <Card className="h-fit">
          <header className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-heading font-semibold text-[color:var(--text-primary)]">Tarefas atrasadas</h2>
            <Link to="/tasks" className="text-sm font-semibold text-[color:var(--brand)] hover:text-[color:var(--brand-strong)]">Resolver atrasos</Link>
          </header>

          {overdueTasks.length === 0 ? (
            <p className="text-sm text-[color:var(--text-muted)]">Sem tarefas atrasadas.</p>
          ) : (
            <ul className="space-y-2 text-sm text-[color:var(--text-secondary)]">
              {overdueTasks.map((task) => (
                <li key={task.id} className="rounded-lg border border-[color:var(--border)] px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold text-[color:var(--text-primary)]">{task.title}</p>
                    <Badge className={priorityTone[task.priority] || priorityTone.medium}>{task.priority}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  )
}
