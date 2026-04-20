import { Link } from 'react-router-dom'
import { Badge } from '../ui'
import { priorityLabels, priorityTone, statusLabels, statusTone } from '../../constants/taskMeta'

const dueDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
})

export default function TaskCard({ task, projectName, favorite, onToggleFavorite, onStartFocus }) {
  const focusMinutes = Math.max(0, Math.round((task.focus_seconds || 0) / 60))

  return (
    <article className="group card interactive-lift p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 break-words font-semibold text-[color:var(--text-primary)]">{task.title}</p>
        <button
          type="button"
          onClick={() => onToggleFavorite?.(task)}
          className="rounded-md px-1 text-[color:var(--text-muted)] transition hover:text-amber-500"
          aria-label={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
        >
          {favorite ? '★' : '☆'}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className={`text-xs font-semibold ${statusTone[task.status] || 'text-[color:var(--text-muted)]'}`}>
          {statusLabels[task.status] || task.status}
        </span>
        <Badge className={priorityTone[task.priority] || priorityTone.medium}>
          {priorityLabels[task.priority] || task.priority}
        </Badge>
      </div>

      <p className="mt-2 truncate text-xs font-medium text-[color:var(--text-muted)]">
        Projeto: {projectName || '-'}
      </p>

      <div className="mt-3 flex items-center justify-between text-xs text-[color:var(--text-muted)]">
        <span>{task.due_date ? `Prazo ${dueDateFormatter.format(new Date(task.due_date))}` : 'Sem prazo'}</span>
        <span>{focusMinutes > 0 ? `${focusMinutes}m foco` : 'sem foco'}</span>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onStartFocus?.(task.id)}
            className="rounded border border-[color:var(--border)] bg-[color:var(--bg-soft)] px-2 py-1 font-semibold text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-elevated)]"
          >
            Foco
          </button>
          <Link
            to={`/board/${task.board_id}`}
            className="rounded border border-[color:var(--border)] bg-[color:var(--bg-soft)] px-2 py-1 font-semibold text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-elevated)]"
          >
            Board
          </Link>
        </div>
      </div>
    </article>
  )
}
