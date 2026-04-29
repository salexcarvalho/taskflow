import { Link } from 'react-router-dom'
import { Badge, PlayIcon, PencilIcon, BoardIcon, TrashIcon, StarIcon } from '../ui'
import { priorityLabels, priorityTone, statusLabels, statusTone, taskStatusOptions } from '../../constants/taskMeta'

const dueDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
})

export default function TaskCard({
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
    <article className="task-card group card interactive-lift p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-semibold text-[color:var(--text-primary)]">{task.title}</p>
          <p className="mt-1 truncate text-xs font-medium text-[color:var(--text-muted)]">
            {boardName || '-'} / {projectName || 'Sem projeto'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleFavorite?.(task)}
          className="task-icon-button h-8 w-8 shrink-0"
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

      <div className="mt-3">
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
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-soft)]/60 p-2">
          <p className="font-bold uppercase tracking-[0.08em] text-[color:var(--text-muted)]">Prazo</p>
          <p className="mt-1 font-semibold text-[color:var(--text-primary)]">
            {task.due_date ? dueDateFormatter.format(new Date(task.due_date)) : 'Sem prazo'}
          </p>
        </div>
        <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-soft)]/60 p-2">
          <p className="font-bold uppercase tracking-[0.08em] text-[color:var(--text-muted)]">Tempo</p>
          <p className="mt-1 font-semibold text-[color:var(--text-primary)]">
            {focusMinutes > 0 ? `${focusMinutes}m foco` : '0m foco'}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="task-meta-pill">Est: {task.estimated_time_minutes || 0}m</span>
        <span className="task-meta-pill">Real: {task.actual_time_minutes || 0}m</span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5">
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
      </div>
    </article>
  )
}
