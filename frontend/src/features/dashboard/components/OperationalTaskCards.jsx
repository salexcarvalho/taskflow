import { Link } from 'react-router-dom'
import { Badge, Card } from '../../../components/ui'
import { priorityTone } from '../../../constants/taskMeta'

export function RunningTasksCard({ runningTasks }) {
  return (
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
  )
}

export function OverdueTasksCard({ overdueTasks }) {
  return (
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
  )
}