import { Link } from 'react-router-dom'
import { Avatar, Badge, PlayIcon, PencilIcon, BoardIcon, TrashIcon, StarIcon } from '../ui'
import { priorityLabels, priorityTone, statusLabels, statusTone, taskStatusOptions } from '../../constants/taskMeta'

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
  onEdit,
  onDelete,
  onQuickStatus,
}) {
  const focusMinutes = Math.max(0, Math.round((task.focus_seconds || 0) / 60))
  const isBlocked = task.status === 'blocked' || Boolean(task.is_blocked)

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
            <StarIcon className="h-4 w-4" filled={favorite} />
          </button>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[color:var(--text-primary)]">{task.title}</p>
            <div className="mt-1 flex items-center gap-2">
              <p className={`text-xs font-semibold ${statusTone[task.status] || 'text-[color:var(--text-muted)]'}`}>
                {statusLabels[task.status] || task.status}
              </p>
              {isBlocked ? (
                <span className="rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-700">
                  Bloqueada
                </span>
              ) : null}
            </div>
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
          <span className="rounded-full bg-[color:var(--bg-soft)] px-2 py-1 text-[11px] font-semibold text-[color:var(--text-muted)]">
            Est: {task.estimated_time_minutes || 0}m
          </span>
          <span className="rounded-full bg-[color:var(--bg-soft)] px-2 py-1 text-[11px] font-semibold text-[color:var(--text-muted)]">
            Real: {task.actual_time_minutes || 0}m
          </span>
          <select
            className="rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-2 py-1 text-xs font-semibold text-[color:var(--text-secondary)]"
            value={task.status || 'backlog'}
            onChange={(event) => onQuickStatus?.(task, event.target.value)}
            aria-label="Alterar status da tarefa"
          >
            {taskStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <Avatar name={task.assignee_name || 'U'} size="sm" />
          <button
            type="button"
            onClick={() => onStartFocus?.(task.id)}
            className="rounded-md border border-[color:var(--border)] p-2 text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-soft)]"
            aria-label="Iniciar foco"
          >
            <PlayIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(task)}
            className="rounded-md border border-[color:var(--border)] p-2 text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-soft)]"
            aria-label="Editar tarefa"
          >
            <PencilIcon className="h-4 w-4" />
          </button>
          <Link
            to={`/board/${task.board_id}`}
            className="rounded-md border border-[color:var(--border)] p-2 text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-soft)]"
            aria-label="Ver board"
          >
            <BoardIcon className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => onDelete?.(task)}
            className="rounded-md border border-rose-200 p-2 text-rose-700 hover:bg-rose-50"
            aria-label="Excluir tarefa"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  )
}
