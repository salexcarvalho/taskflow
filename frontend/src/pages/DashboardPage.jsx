import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as tasksApi from '../api/tasks'
import * as dashboardApi from '../api/dashboard'
import * as focusApi from '../api/focus'
import * as aiApi from '../api/ai'
import AiSuggestionCard from '../features/dashboard/components/AiSuggestionCard'
import DashboardHero from '../features/dashboard/components/DashboardHero'
import DashboardStats from '../features/dashboard/components/DashboardStats'
import { OverdueTasksCard, RunningTasksCard } from '../features/dashboard/components/OperationalTaskCards'
import TodayTasksCard from '../features/dashboard/components/TodayTasksCard'
import { getTodayDateString, sumFocusSecondsToday } from '../features/dashboard/utils/dashboardMetrics'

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

  const tasks = useMemo(() => taskListData?.items || [], [taskListData?.items])

  const dashboardMetrics = dashboardData?.metrics || {
    open: 0,
    in_progress: 0,
    overdue: 0,
    done_this_week: 0,
  }

  const todayDateString = getTodayDateString()

  const tasksToday = useMemo(() => {
    return tasks
      .filter((task) => task.due_date && String(task.due_date).slice(0, 10) === todayDateString)
      .filter((task) => !['done', 'canceled', 'cancelled'].includes(task.status))
      .slice(0, 6)
  }, [tasks, todayDateString])

  const focusSecondsToday = dashboardData?.focus_today_seconds ?? sumFocusSecondsToday(focusHistory?.items || [])
  const runningTasks = dashboardData?.running_tasks || []
  const overdueTasks = dashboardData?.overdue_tasks || []
  const totalActiveTasks = dashboardMetrics.open || 0
  const progressPercent = totalActiveTasks + dashboardMetrics.done_this_week > 0
    ? Math.round((dashboardMetrics.done_this_week / (totalActiveTasks + dashboardMetrics.done_this_week)) * 100)
    : 0

  const topAiSuggestion = aiPriorities[0]

  return (
    <div className="space-y-6">
      <DashboardHero />

      <DashboardStats
        activeFocusSession={activeFocusSession}
        dashboardMetrics={dashboardMetrics}
        focusSecondsToday={focusSecondsToday}
        progressPercent={progressPercent}
        tasksToday={tasksToday}
      />

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <TodayTasksCard
          isFavorite={isFavorite}
          onToggleFavorite={(task) => toggleFavorite({ id: task.id, type: 'task', label: task.title, path: '/tasks' })}
          tasksToday={tasksToday}
        />
        <AiSuggestionCard aiStuckTasks={aiStuckTasks} topAiSuggestion={topAiSuggestion} />
      </section>

      <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <RunningTasksCard runningTasks={runningTasks} />
        <OverdueTasksCard overdueTasks={overdueTasks} />
      </section>
    </div>
  )
}
