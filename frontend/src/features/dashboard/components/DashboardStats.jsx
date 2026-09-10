import { StatCard } from '../../../components/ui'
import { formatDuration } from '../utils/dashboardMetrics'

export default function DashboardStats({ activeFocusSession, dashboardMetrics, focusSecondsToday, progressPercent, tasksToday }) {
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Métricas principais">
      <StatCard label="Hoje" value={dashboardMetrics.due_today ?? tasksToday.length} hint="tarefas com prazo hoje" />
      <StatCard label="Em execução" value={dashboardMetrics.in_progress} hint={activeFocusSession ? 'sessão de foco ativa' : 'tarefas em andamento'} tone="info" />
      <StatCard label="Tempo focado" value={formatDuration(focusSecondsToday)} hint="total de hoje" tone="success" />
      <StatCard label="Atrasadas" value={dashboardMetrics.overdue} hint="precisam de ação" tone="danger" />
      <StatCard label="Abertas" value={dashboardMetrics.open} hint="ativas no workspace" tone="warning" />
      <StatCard label="Progresso" value={`${progressPercent}%`} hint="conclusão semanal" />
    </section>
  )
}