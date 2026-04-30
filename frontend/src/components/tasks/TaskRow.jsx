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
    <tr className="group">
      <td>
        <div className="flex min-w-0 items-start gap-3">
          <button
            type="button"
            onClick={() => onToggleFavorite?.(task)}
            className="task-icon-button mt-0.5 h-8 w-8 shrink-0"
            aria-label={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          >
            <StarIcon className="h-4 w-4" filled={favorite} />
          </button>
          <div className="min-w-0">
            <p className="max-w-[24rem] truncate font-semibold text-[color:var(--text-primary)]">{task.title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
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
      <td>
        <div className="space-y-1 text-sm">
          <p className="max-w-[14rem] truncate font-semibold text-[color:var(--text-primary)]">{boardName || '-'}</p>
          <p className="max-w-[14rem] truncate text-xs font-medium text-[color:var(--text-muted)]">
            {projectName || 'Sem projeto'}
          </p>
        </div>
      </td>
      <td>
        <Badge className={priorityTone[task.priority] || priorityTone.medium}>
          {priorityLabels[task.priority] || task.priority}
        </Badge>
      </td>
      <td className="text-sm font-semibold text-[color:var(--text-secondary)]">
        {task.due_date ? dueDateFormatter.format(new Date(task.due_date)) : '-'}
      </td>
      <td>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="task-meta-pill" title="Tempo focado">
            {focusMinutes > 0 ? `${focusMinutes}m` : '0m'}
          </span>
          <span className="task-meta-pill" title="Tempo estimado">
            Est: {task.estimated_time_minutes || 0}m
          </span>
          <span className="task-meta-pill" title="Tempo real">
            Real: {task.actual_time_minutes || 0}m
          </span>
        </div>
      </td>
      <td>
        <select
          className="input task-status-select"
          value={task.status || 'backlog'}
          onChange={(event) => onQuickStatus?.(task, event.target.value)}
          aria-label="Alterar status da tarefa"
        >
          {taskStatusOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </td>
      <td>
        <div className="flex items-center justify-end gap-1.5">
          <Avatar name={task.assignee_name || '?'} size="sm" src={task.assignee_avatar_url} />
          <button
            type="button"
            onClick={() => onStartFocus?.(task.id)}
            className="task-icon-button"
            aria-label="Iniciar foco"
          >
            <PlayIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(task)}
            className="task-icon-button"
            aria-label="Editar tarefa"
          >
            <PencilIcon className="h-4 w-4" />
          </button>
          <Link
            to={`/board/${task.board_id}`}
            className="task-icon-button"
            aria-label="Ver board"
          >
            <BoardIcon className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => onDelete?.(task)}
            className="task-icon-button danger"
            aria-label="Excluir tarefa"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  )
}
