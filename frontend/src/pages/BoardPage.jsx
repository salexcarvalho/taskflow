import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import * as tasksApi from '../api/tasks'
import { useUI } from '../context/UIContext'
import { Badge, Card, StarIcon, ArrowLeftIcon } from '../components/ui'
import { priorityTone, statusLabels } from '../constants/taskMeta'

function sortColumns(columns = []) {
  return [...columns]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((column) => ({
      ...column,
      tasks: [...(column.tasks || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    }))
}

function applyTaskMove(columns, meta, targetColumnId, targetIndex) {
  const next = columns.map((column) => ({ ...column, tasks: [...(column.tasks || [])] }))
  const source = next.find((column) => column.id === meta.columnId)
  const destination = next.find((column) => column.id === targetColumnId)

  if (!source || !destination) return null

  const sourceIndex = source.tasks.findIndex((task) => task.id === meta.taskId)
  if (sourceIndex < 0) return null

  let insertIndex = Math.max(0, Math.min(targetIndex, destination.tasks.length))
  if (meta.columnId === targetColumnId && sourceIndex < insertIndex) {
    insertIndex -= 1
  }

  if (meta.columnId === targetColumnId && sourceIndex === insertIndex) {
    return null
  }

  const [task] = source.tasks.splice(sourceIndex, 1)
  if (!task) return null

  destination.tasks.splice(insertIndex, 0, task)

  return {
    columns: next,
    insertIndex,
  }
}

export default function BoardPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toggleFavorite, isFavorite } = useUI()
  const [localColumns, setLocalColumns] = useState([])
  const [dragMeta, setDragMeta] = useState(null)
  const [dropHint, setDropHint] = useState(null)

  const { data: board, isLoading } = useQuery({
    queryKey: ['board', id],
    queryFn: () => boardsApi.getBoard(id),
    enabled: Boolean(id),
  })

  useEffect(() => {
    setLocalColumns(sortColumns(board?.columns || []))
  }, [board?.columns])

  const moveTaskMutation = useMutation({
    mutationFn: ({ taskId, columnId, position }) =>
      tasksApi.moveTask(taskId, {
        column_id: columnId,
        position,
      }),
    onError: (_error, variables) => {
      if (variables?.previousColumns) {
        setLocalColumns(variables.previousColumns)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['board', id] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })

  const totalTasks = useMemo(
    () => localColumns.reduce((acc, column) => acc + (column.tasks?.length || 0), 0),
    [localColumns]
  )

  const readDragMeta = (event) => {
    if (dragMeta) return dragMeta
    try {
      const payload = event.dataTransfer.getData('text/plain')
      if (!payload) return null
      const parsed = JSON.parse(payload)
      if (!parsed?.taskId || !parsed?.columnId) return null
      return parsed
    } catch {
      return null
    }
  }

  const performMove = (event, targetColumnId, targetIndex) => {
    const meta = readDragMeta(event)
    if (!meta) return

    const previousColumns = localColumns
    const result = applyTaskMove(localColumns, meta, targetColumnId, targetIndex)
    if (!result) return

    setLocalColumns(result.columns)
    moveTaskMutation.mutate({
      taskId: meta.taskId,
      columnId: targetColumnId,
      position: result.insertIndex,
      previousColumns,
    })
  }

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
          <Link
            to="/boards"
            className="btn btn-secondary inline-flex h-10 w-10 items-center justify-center p-0"
            aria-label="Voltar aos boards"
          >
            <ArrowLeftIcon className="h-4 w-4" />
          </Link>
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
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
            className="rounded-full border border-slate-200 p-3 text-slate-600 hover:bg-[color:var(--bg-soft)]"
            aria-label={isFavorite('board', board.id) ? 'Remover board dos favoritos' : 'Favoritar board'}
          >
            <StarIcon className="h-4 w-4" filled={isFavorite('board', board.id)} />
          </button>
        </div>

        <div className="mt-4 inline-flex items-center rounded-full border border-slate-200 bg-[color:var(--bg-surface)] px-3 py-2 text-sm text-slate-600">
          <span className="tabular-nums font-semibold text-slate-900">{totalTasks}</span>
          <span className="ml-1">tarefas em {localColumns.length || 0} colunas.</span>
        </div>
      </Card>

      <section className="overflow-x-auto" aria-label="Colunas do board">
        <div className="flex min-w-full gap-4 pb-2">
          {localColumns.map((column) => (
            <Card
              key={column.id}
              className="w-[320px] shrink-0 bg-[color:var(--bg-elevated)]"
              onDragOver={(event) => {
                event.preventDefault()
                setDropHint({ columnId: column.id, index: column.tasks?.length || 0 })
              }}
              onDrop={(event) => {
                event.preventDefault()
                performMove(event, column.id, column.tasks?.length || 0)
                setDropHint(null)
                setDragMeta(null)
              }}
            >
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
                {column.tasks?.map((task, taskIndex) => (
                  <article
                    key={task.id}
                    draggable
                    onDragStart={(event) => {
                      const payload = { taskId: task.id, columnId: column.id }
                      setDragMeta(payload)
                      event.dataTransfer.effectAllowed = 'move'
                      event.dataTransfer.setData('text/plain', JSON.stringify(payload))
                    }}
                    onDragEnd={() => {
                      setDragMeta(null)
                      setDropHint(null)
                    }}
                    onDragOver={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      setDropHint({ columnId: column.id, index: taskIndex })
                    }}
                    onDrop={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      performMove(event, column.id, taskIndex)
                      setDropHint(null)
                      setDragMeta(null)
                    }}
                    className={`group rounded-xl border bg-[color:var(--bg-surface)] p-3 transition hover:bg-[color:var(--bg-soft)] ${
                      dropHint?.columnId === column.id && dropHint.index === taskIndex
                        ? 'border-teal-400 ring-1 ring-teal-300'
                        : 'border-slate-200'
                    } ${dragMeta?.taskId === task.id ? 'opacity-70' : ''}`}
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

                {dropHint?.columnId === column.id && dropHint.index === (column.tasks?.length || 0) ? (
                  <div className="rounded-lg border border-dashed border-teal-400 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-teal-700">
                    Solte aqui para mover
                  </div>
                ) : null}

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
