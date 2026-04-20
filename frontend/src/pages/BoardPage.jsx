import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import { useUI } from '../context/UIContext'
import { Badge, Card } from '../components/ui'
import { priorityTone, statusLabels } from '../constants/taskMeta'

export default function BoardPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toggleFavorite, isFavorite } = useUI()

  const { data: board, isLoading } = useQuery({
    queryKey: ['board', id],
    queryFn: () => boardsApi.getBoard(id),
    enabled: Boolean(id),
  })

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando board...</p>
      </Card>
    )
  }

  if (!board) {
    return (
      <Card className="text-center">
        <h1 className="text-xl font-heading font-semibold text-slate-900">Board não encontrado</h1>
        <p className="mt-2 text-slate-500">Verifique o link ou retorne para a visão geral.</p>
        <div className="mt-4">
          <Link to="/boards" className="btn btn-secondary">
            Voltar
          </Link>
        </div>
      </Card>
    )
  }

  const totalTasks = board.columns?.reduce((acc, column) => acc + (column.tasks?.length || 0), 0) || 0

  return (
    <div className="space-y-6">
      <Card soft>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="h-10 w-1.5 rounded-full"
              style={{ backgroundColor: board.color || '#0f766e' }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-heading font-bold text-slate-900">{board.name}</h1>
              {board.description ? <p className="mt-1 text-slate-600">{board.description}</p> : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              toggleFavorite({
                id: board.id,
                type: 'board',
                label: board.name,
                path: `/board/${board.id}`,
              })
            }
            className="rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-[color:var(--bg-soft)]"
          >
            {isFavorite('board', board.id) ? '★ Favorito' : '☆ Favoritar'}
          </button>
        </div>

        <div className="mt-4 inline-flex items-center rounded-full border border-slate-200 bg-[color:var(--bg-surface)] px-3 py-2 text-sm text-slate-600">
          <span className="tabular-nums font-semibold text-slate-900">{totalTasks}</span>
          <span className="ml-1">tarefas em {board.columns?.length || 0} colunas.</span>
        </div>
      </Card>

      <section className="overflow-x-auto" aria-label="Colunas do board">
        <div className="flex min-w-full gap-4 pb-2">
          {board.columns?.map((column) => (
            <Card key={column.id} className="w-[320px] shrink-0 bg-[color:var(--bg-elevated)]">
              <header className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: column.color || '#0f766e' }}
                    aria-hidden="true"
                  />
                  <h2 className="font-heading font-semibold text-slate-900">{column.name}</h2>
                </div>
                <span className="tabular-nums rounded-full bg-[color:var(--bg-surface)] px-2 py-1 text-xs font-semibold text-slate-600">
                  {column.tasks?.length || 0}
                </span>
              </header>

              <div className="space-y-2">
                {column.tasks?.map((task) => (
                  <article
                    key={task.id}
                    className="group rounded-xl border border-slate-200 bg-[color:var(--bg-surface)] p-3 transition hover:bg-[color:var(--bg-soft)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-semibold text-slate-900">{task.title}</p>
                      <button
                        type="button"
                        onClick={() =>
                          toggleFavorite({
                            id: task.id,
                            type: 'task',
                            label: task.title,
                            path: '/tasks',
                          })
                        }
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
                        onClick={() => navigate(`/focus?task=${task.id}`)}
                        className="rounded-full border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-[color:var(--bg-surface)]"
                      >
                        Iniciar foco
                      </button>
                    </div>
                  </article>
                ))}

                {!column.tasks?.length ? (
                  <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500">
                    Nenhuma tarefa nesta coluna.
                  </p>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
