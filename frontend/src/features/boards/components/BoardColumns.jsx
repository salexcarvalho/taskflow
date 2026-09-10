import { Badge, Card } from '../../../components/ui'
import { priorityTone, statusLabels } from '../../../constants/taskMeta'
import { DEFAULT_PRIMARY_COLOR } from '../../../lib/branding'

export default function BoardColumns({ columns, dragMeta, dropHint, isFavorite, onDragEnd, onDragOverTask, onDropTask, onStartDrag, onStartFocus, onToggleFavorite, setDropHint }) {
  return (
    <section className="overflow-x-auto" aria-label="Colunas do board">
      <div className="flex min-w-full gap-4 pb-2">
        {columns.map((column) => (
          <BoardColumn
            key={column.id}
            column={column}
            dragMeta={dragMeta}
            dropHint={dropHint}
            isFavorite={isFavorite}
            onDragEnd={onDragEnd}
            onDragOverTask={onDragOverTask}
            onDropTask={onDropTask}
            onStartDrag={onStartDrag}
            onStartFocus={onStartFocus}
            onToggleFavorite={onToggleFavorite}
            setDropHint={setDropHint}
          />
        ))}
      </div>
    </section>
  )
}

function BoardColumn({ column, dragMeta, dropHint, isFavorite, onDragEnd, onDragOverTask, onDropTask, onStartDrag, onStartFocus, onToggleFavorite, setDropHint }) {
  const tasks = column.tasks || []

  return (
    <Card
      className="w-[320px] shrink-0 bg-[color:var(--bg-elevated)]"
      onDragOver={(event) => {
        event.preventDefault()
        setDropHint({ columnId: column.id, index: tasks.length })
      }}
      onDrop={(event) => onDropTask(event, column.id, tasks.length)}
    >
      <header className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: column.color || DEFAULT_PRIMARY_COLOR }}
            aria-hidden="true"
          />
          <div>
            <h2 className="font-heading font-semibold text-slate-900">{column.name}</h2>
            {column.status ? (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Status: {statusLabels[column.status] || column.status}
              </p>
            ) : null}
          </div>
        </div>
        <span className="tabular-nums rounded-full bg-[color:var(--bg-surface)] px-2 py-1 text-xs font-semibold text-slate-600">
          {tasks.length}
        </span>
      </header>

      <div className="space-y-2">
        {tasks.map((task, taskIndex) => (
          <BoardTaskCard
            key={task.id}
            columnId={column.id}
            dragMeta={dragMeta}
            dropHint={dropHint}
            isFavorite={isFavorite}
            onDragEnd={onDragEnd}
            onDragOverTask={onDragOverTask}
            onDropTask={onDropTask}
            onStartDrag={onStartDrag}
            onStartFocus={onStartFocus}
            onToggleFavorite={onToggleFavorite}
            task={task}
            taskIndex={taskIndex}
          />
        ))}

        {dropHint?.columnId === column.id && dropHint.index === tasks.length ? (
          <div className="rounded-lg border border-dashed border-teal-400 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-teal-700">
            Solte aqui para mover
          </div>
        ) : null}

        {tasks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500">
            Nenhuma tarefa nesta coluna.
          </p>
        ) : null}
      </div>
    </Card>
  )
}

function BoardTaskCard({ columnId, dragMeta, dropHint, isFavorite, onDragEnd, onDragOverTask, onDropTask, onStartDrag, onStartFocus, onToggleFavorite, task, taskIndex }) {
  return (
    <article
      draggable
      onDragStart={(event) => onStartDrag(event, task.id, columnId)}
      onDragEnd={onDragEnd}
      onDragOver={(event) => onDragOverTask(event, columnId, taskIndex)}
      onDrop={(event) => onDropTask(event, columnId, taskIndex)}
      className={`group rounded-xl border bg-[color:var(--bg-surface)] p-3 transition hover:bg-[color:var(--bg-soft)] ${
        dropHint?.columnId === columnId && dropHint.index === taskIndex
          ? 'border-teal-400 ring-1 ring-teal-300'
          : 'border-slate-200'
      } ${dragMeta?.taskId === task.id ? 'opacity-70' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-sm font-semibold text-slate-900">{task.title}</p>
        <button
          type="button"
          onClick={() => onToggleFavorite({ id: task.id, type: 'task', label: task.title, path: '/tasks' })}
          className="text-slate-300 hover:text-amber-500"
          aria-label="Favoritar tarefa"
        >
          {isFavorite('task', task.id) ? '★' : '☆'}
        </button>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <Badge className={priorityTone[task.priority] || priorityTone.medium}>{task.priority || 'medium'}</Badge>
        <span className="text-xs font-semibold text-slate-500">{statusLabels[task.status] || task.status}</span>
      </div>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={() => onStartFocus(task.id)}
          className="rounded-full border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-[color:var(--bg-surface)]"
        >
          Iniciar foco
        </button>
      </div>
    </article>
  )
}