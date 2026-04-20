import { Link } from 'react-router-dom'
import { Badge, PlayIcon, PencilIcon, BoardIcon, TrashIcon, StarIcon } from '../ui'
import { priorityLabels, priorityTone, statusLabels, statusTone, taskStatusOptions } from '../../constants/taskMeta'

const dueDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
})

export default function TaskCard({ task, projectName, favorite, onToggleFavorite, onStartFocus, onEdit, onDelete, onQuickStatus }) {
  const focusMinutes = Math.max(0, Math.round((task.focus_seconds || 0) / 60))
  const isBlocked = task.status === 'blocked' || Boolean(task.is_blocked)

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
          <StarIcon className="h-4 w-4" filled={favorite} />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold ${statusTone[task.status] || 'text-[color:var(--text-muted)]'}`}>
            {statusLabels[task.status] || task.status}
          </span>
          {isBlocked ? (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-700">
              Bloqueada
            </span>
          ) : null}
        </div>
        <Badge className={priorityTone[task.priority] || priorityTone.medium}>
          {priorityLabels[task.priority] || task.priority}
        </Badge>
      </div>

      <div className="mt-2">
        <select
          className="input py-1.5 text-xs"
          value={task.status || 'backlog'}
          onChange={(event) => onQuickStatus?.(task, event.target.value)}
          aria-label="Alterar status da tarefa"
        >
          {taskStatusOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <p className="mt-2 truncate text-xs font-medium text-[color:var(--text-muted)]">
        Projeto: {projectName || '-'}
      </p>

      <div className="mt-3 flex items-center justify-between text-xs text-[color:var(--text-muted)]">
        <span>{task.due_date ? `Prazo ${dueDateFormatter.format(new Date(task.due_date))}` : 'Sem prazo'}</span>
        <span>{focusMinutes > 0 ? `${focusMinutes}m foco` : 'sem foco'}</span>
      </div>

      <div className="mt-1 flex items-center justify-between text-[11px] text-[color:var(--text-muted)]">
        <span>Est: {task.estimated_time_minutes || 0}m</span>
        <span>Real: {task.actual_time_minutes || 0}m</span>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onStartFocus?.(task.id)}
            className="rounded border border-[color:var(--border)] bg-[color:var(--bg-soft)] p-2 text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-elevated)]"
            aria-label="Iniciar foco"
          >
            <PlayIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(task)}
            className="rounded border border-[color:var(--border)] bg-[color:var(--bg-soft)] p-2 text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-elevated)]"
            aria-label="Editar tarefa"
          >
            <PencilIcon className="h-4 w-4" />
          </button>
          <Link
            to={`/board/${task.board_id}`}
            className="rounded border border-[color:var(--border)] bg-[color:var(--bg-soft)] p-2 text-[color:var(--text-secondary)] hover:bg-[color:var(--bg-elevated)]"
            aria-label="Ver board"
          >
            <BoardIcon className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => onDelete?.(task)}
            className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100"
            aria-label="Excluir tarefa"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  )
}
