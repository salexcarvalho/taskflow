import { Link } from 'react-router-dom'
import { Avatar, Badge } from '../ui'
import { priorityLabels, priorityTone, statusLabels, statusTone } from '../../constants/taskMeta'

const dueDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export default function TaskRow({
  task,
  boardName,
  projectName,
  favorite,
  onToggleFavorite,
  onStartFocus,
}) {
  const focusMinutes = Math.max(0, Math.round((task.focus_seconds || 0) / 60))

  return (
    <tr className="group border-b border-[color:var(--border)] transition-colors hover:bg-[color:var(--bg-soft)]/60">
      <td className="px-3 py-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => onToggleFavorite?.(task)}
            className="mt-0.5 text-[color:var(--text-muted)] transition hover:text-amber-500"
            aria-label={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          >
            {favorite ? '★' : '☆'}
          </button>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[color:var(--text-primary)]">{task.title}</p>
            <p className={`mt-1 text-xs font-semibold ${statusTone[task.status] || 'text-[color:var(--text-muted)]'}`}>
              {statusLabels[task.status] || task.status}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-sm text-[color:var(--text-secondary)]">{boardName || '-'}</td>
      <td className="px-3 py-3 text-sm text-[color:var(--text-secondary)]">{projectName || '-'}</td>
      <td className="px-3 py-3">
        <Badge className={priorityTone[task.priority] || priorityTone.medium}>
          {priorityLabels[task.priority] || task.priority}
        </Badge>
      </td>
      <td className="px-3 py-3 text-sm text-[color:var(--text-secondary)]">
        {task.due_date ? dueDateFormatter.format(new Date(task.due_date)) : '-'}
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2 opacity-70 transition group-hover:opacity-100">
          <span className="rounded-full bg-[color:var(--bg-soft)] px-2 py-1 text-[11px] font-semibold text-[color:var(--text-muted)]">
            {focusMinutes > 0 ? `${focusMinutes}m` : '0m'}
          </span>
          <Avatar name={task.assignee_name || 'U'} size="sm" />
          <button
            type="button"
            onClick={() => onStartFocus?.(task.id)}
            className="rounded-md border border-[color:var(--border)] px-2 py-1 text-xs font-semibold text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-soft)]"
          >
            Iniciar foco
          </button>
          <Link
            to={`/board/${task.board_id}`}
            className="rounded-md border border-[color:var(--border)] px-2 py-1 text-xs font-semibold text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-soft)]"
          >
            Board
          </Link>
        </div>
      </td>
    </tr>
  )
}
