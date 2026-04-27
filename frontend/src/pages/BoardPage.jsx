import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import * as tasksApi from '../api/tasks'
import { useUI } from '../context/UIContext'
import { Badge, Card, StarIcon, ArrowLeftIcon } from '../components/ui'
import { priorityTone, statusLabels, taskStatusOptions } from '../constants/taskMeta'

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

  destination.tasks.splice(insertIndex, 0, {
    ...task,
    column_id: targetColumnId,
    status: destination.status || task.status,
  })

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
  const [columnDraft, setColumnDraft] = useState({
    name: '',
    status: 'open',
    color: '#6B7280',
  })
  const [columnFeedback, setColumnFeedback] = useState('')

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
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const addColumnMutation = useMutation({
    mutationFn: (payload) => boardsApi.addColumn(id, payload),
    onSuccess: () => {
      setColumnFeedback('Coluna adicionada ao board.')
      setColumnDraft({ name: '', status: 'open', color: '#6B7280' })
      queryClient.invalidateQueries({ queryKey: ['board', id] })
    },
    onError: (error) => {
      setColumnFeedback(error?.response?.data?.detail || error?.message || 'Não foi possível adicionar a coluna.')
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

  const handleCreateColumn = (event) => {
    event.preventDefault()
    const trimmedName = columnDraft.name.trim()
    if (!trimmedName) return

    setColumnFeedback('')
    addColumnMutation.mutate({
      name: trimmedName,
      status: columnDraft.status,
      color: columnDraft.color,
      position: localColumns.length,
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

      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-lg font-heading font-semibold text-slate-900">Adicionar coluna</h2>
            <p className="mt-1 text-sm text-slate-500">
              Crie quantas colunas precisar e vincule cada uma ao status que a tarefa deve assumir quando for movida.
            </p>
          </div>

          <form className="grid w-full gap-3 md:grid-cols-[1.6fr_1fr_auto_auto] lg:max-w-4xl" onSubmit={handleCreateColumn}>
            <input
              className="input"
              placeholder="Nome da nova coluna"
              value={columnDraft.name}
              onChange={(event) => setColumnDraft((current) => ({ ...current, name: event.target.value }))}
            />
            <select
              className="input"
              value={columnDraft.status}
              onChange={(event) => setColumnDraft((current) => ({ ...current, status: event.target.value }))}
            >
              {taskStatusOptions
                .filter((option) => option.value !== 'cancelled')
                .map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
            </select>
            <input
              type="color"
              className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-2"
              value={columnDraft.color}
              onChange={(event) => setColumnDraft((current) => ({ ...current, color: event.target.value }))}
              aria-label="Cor da coluna"
            />
            <button className="btn btn-primary h-11" type="submit" disabled={addColumnMutation.isPending || !columnDraft.name.trim()}>
              {addColumnMutation.isPending ? 'Adicionando...' : 'Adicionar'}
            </button>
          </form>
        </div>

        {columnFeedback ? (
          <p className={`mt-3 text-sm ${columnFeedback.includes('adicionada') ? 'text-emerald-700' : 'text-rose-700'}`}>
            {columnFeedback}
          </p>
        ) : null}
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

                {column.tasks?.length === 0 ? (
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
