import { Card } from '../../../components/ui'
import { TaskCard, TaskRow } from '../../../components/tasks'

export default function TasksListSection({
  boardById,
  filteredTasks,
  isFavorite,
  isLoading,
  onDelete,
  onEdit,
  onQuickStatus,
  onStartFocus,
  onToggleFavorite,
  projectById,
  total,
}) {
  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando tarefas...</p>
      </Card>
    )
  }

  if (!filteredTasks.length) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">Nenhuma tarefa encontrada.</p>
        <p className="mt-1 text-sm text-slate-500">Ajuste os filtros ou crie a próxima tarefa crítica.</p>
      </Card>
    )
  }

  return (
    <section className="flex flex-col gap-4" aria-label="Lista de tarefas">
      <Card className="task-list-shell hidden md:block">
        <div className="task-list-summary">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[color:var(--text-muted)]">
              Lista priorizada
            </p>
            <p className="text-sm font-semibold text-[color:var(--text-primary)]">
              Mostrando {filteredTasks.length} de {total} tarefas
            </p>
          </div>
          <p className="rounded-full border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 py-1 text-xs font-bold text-[color:var(--text-secondary)]">
            Ações rápidas no fim da linha
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="task-table">
            <colgroup>
              <col className="w-[27%]" />
              <col className="w-[14%]" />
              <col className="w-[8%]" />
              <col className="w-[8%]" />
              <col className="w-[14%]" />
              <col className="w-[11%]" />
              <col className="w-[18%]" />
            </colgroup>
            <thead>
              <tr>
                <th>Tarefa</th>
                <th>Contexto</th>
                <th>Prioridade</th>
                <th>Prazo</th>
                <th>Tempo</th>
                <th>Status</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  boardName={boardById.get(task.board_id)?.name || '-'}
                  projectName={projectById.get(task.project_id)?.title || '-'}
                  favorite={isFavorite('task', task.id)}
                  onToggleFavorite={(item) => onToggleFavorite(item)}
                  onStartFocus={onStartFocus}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onQuickStatus={onQuickStatus}
                />
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filteredTasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            boardName={boardById.get(task.board_id)?.name || '-'}
            projectName={projectById.get(task.project_id)?.title || '-'}
            favorite={isFavorite('task', task.id)}
            onToggleFavorite={(item) => onToggleFavorite(item)}
            onStartFocus={onStartFocus}
            onEdit={onEdit}
            onDelete={onDelete}
            onQuickStatus={onQuickStatus}
          />
        ))}
      </div>
    </section>
  )
}