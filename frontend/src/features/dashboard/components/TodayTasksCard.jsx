import { Link } from 'react-router-dom'
import { Badge, Card } from '../../../components/ui'
import { priorityTone } from '../../../constants/taskMeta'
import { shortDateFormatter } from '../utils/dashboardMetrics'

export default function TodayTasksCard({ isFavorite, onToggleFavorite, tasksToday }) {
  return (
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
                    onClick={() => onToggleFavorite(task)}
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
  )
}