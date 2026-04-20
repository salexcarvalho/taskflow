import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import * as projectsApi from '../api/projects'
import * as tasksApi from '../api/tasks'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { Card, Button } from '../components/ui'
import { TaskCard, TaskRow } from '../components/tasks'

export default function TasksPage() {
  const [showModal, setShowModal] = useState(false)
  const [search, setSearch] = useState('')
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      board_id: '',
      project_id: '',
      priority: 'medium',
      due_date: '',
      tags: '',
    },
  })

  const { data: boards = [] } = useQuery({
    queryKey: ['boards', activeWorkspaceId],
    queryFn: boardsApi.getBoards,
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', activeWorkspaceId],
    queryFn: () => projectsApi.getProjects(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: tasksData, isLoading } = useQuery({
    queryKey: ['tasks', { view: 'all', search }],
    queryFn: () => tasksApi.getTasks({ limit: 100, search: search || undefined }),
  })

  const createMutation = useMutation({
    mutationFn: tasksApi.createTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      setShowModal(false)
      reset()
    },
  })

  useEffect(() => {
    if (!showModal) {
      return undefined
    }

    const onEscape = (event) => {
      if (event.key === 'Escape') {
        setShowModal(false)
      }
    }

    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [showModal])

  const boardById = useMemo(() => new Map(boards.map((board) => [board.id, board])), [boards])
  const projectById = useMemo(() => new Map(projects.map((project) => [project.id, project])), [projects])

  const filteredTasks = useMemo(() => {
    const base = tasksData?.items || []
    if (!search) return base
    const searchTerm = search.toLowerCase()
    return base.filter((task) =>
      String(task.title || '').toLowerCase().includes(searchTerm)
    )
  }, [tasksData?.items, search])

  const onSubmit = (data) => {
    createMutation.mutate({
      ...data,
      board_id: Number.parseInt(data.board_id, 10),
      project_id: Number.parseInt(data.project_id, 10),
      priority: data.priority || 'medium',
      due_date: data.due_date || null,
      tags: data.tags ? data.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
    })
  }

  return (
    <div className="space-y-6">
      <Card soft className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Deep Work Mode</p>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Gestão de Fluxo</h1>
          <p className="text-slate-600">
            <span className="tabular-nums font-semibold">{tasksData?.total || 0}</span> tarefas no workspace.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="input rounded-full bg-[color:var(--bg-elevated)] sm:w-72"
            placeholder="Buscar tarefa..."
            aria-label="Buscar tarefa"
          />
          <Button type="button" onClick={() => setShowModal(true)}>
            + Nova Tarefa
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando tarefas...</p>
        </Card>
      ) : !filteredTasks.length ? (
        <Card className="text-center">
          <p className="text-slate-600">Nenhuma tarefa encontrada.</p>
          <p className="mt-1 text-sm text-slate-500">Ajuste os filtros ou crie a próxima tarefa crítica.</p>
        </Card>
      ) : (
        <section className="space-y-4" aria-label="Lista de tarefas">
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-sm text-slate-500">
                    <th className="px-3 py-3 font-semibold">Tarefa</th>
                    <th className="px-3 py-3 font-semibold">Board</th>
                    <th className="px-3 py-3 font-semibold">Projeto</th>
                    <th className="px-3 py-3 font-semibold">Prioridade</th>
                    <th className="px-3 py-3 font-semibold">Prazo</th>
                    <th className="px-3 py-3 font-semibold">Ações rápidas</th>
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
                      onToggleFavorite={(item) =>
                        toggleFavorite({
                          id: item.id,
                          type: 'task',
                          label: item.title,
                          path: '/tasks',
                        })
                      }
                      onStartFocus={(taskId) => navigate(`/focus?task=${taskId}`)}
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
                projectName={projectById.get(task.project_id)?.title || '-'}
                favorite={isFavorite('task', task.id)}
                onToggleFavorite={(item) =>
                  toggleFavorite({
                    id: item.id,
                    type: 'task',
                    label: item.title,
                    path: '/tasks',
                  })
                }
                onStartFocus={(taskId) => navigate(`/focus?task=${taskId}`)}
              />
            ))}
          </div>
        </section>
      )}

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
            className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="task-modal-title" className="text-xl font-heading font-semibold text-slate-900">
                Nova tarefa
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Fechar modal de nova tarefa"
                className="btn btn-ghost px-2 py-1"
              >
                x
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
              {createMutation.error ? (
                <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Não foi possível criar a tarefa. Revise os campos e tente novamente.
                </div>
              ) : null}

              <div>
                <label htmlFor="task-title" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Título
                </label>
                <input
                  id="task-title"
                  className="input"
                  placeholder="Ex.: Revisar backlog da sprint..."
                  {...register('title', { required: 'Título é obrigatório.' })}
                />
                {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
              </div>

              <div>
                <label htmlFor="task-description" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Descrição
                </label>
                <textarea
                  id="task-description"
                  rows={3}
                  className="input"
                  placeholder="Contexto da tarefa..."
                  {...register('description')}
                />
              </div>

              <div>
                <label htmlFor="task-board" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Board
                </label>
                <select
                  id="task-board"
                  className="input"
                  {...register('board_id', { required: 'Selecione um board.' })}
                >
                  <option value="">Selecione um board</option>
                  {boards.map((board) => (
                    <option key={board.id} value={board.id}>
                      {board.name}
                    </option>
                  ))}
                </select>
                {errors.board_id ? <p className="mt-1 text-sm text-rose-600">{errors.board_id.message}</p> : null}
              </div>

              <div>
                <label htmlFor="task-project" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Projeto
                </label>
                <select
                  id="task-project"
                  className="input"
                  {...register('project_id', { required: 'Selecione um projeto.' })}
                >
                  <option value="">Selecione um projeto</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </select>
                {errors.project_id ? <p className="mt-1 text-sm text-rose-600">{errors.project_id.message}</p> : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="task-priority" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Prioridade
                  </label>
                  <select id="task-priority" className="input" {...register('priority')}>
                    <option value="low">Baixa</option>
                    <option value="medium">Média</option>
                    <option value="high">Alta</option>
                    <option value="urgent">Urgente</option>
                    <option value="critical">Crítica</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-due-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Prazo
                  </label>
                  <input id="task-due-date" type="date" className="input" {...register('due_date')} />
                </div>
              </div>

              <div>
                <label htmlFor="task-tags" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Tags (separadas por vírgula)
                </label>
                <input id="task-tags" className="input" placeholder="frontend, sprint, urgente" {...register('tags')} />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" onClick={() => setShowModal(false)} variant="secondary">
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Criando...' : 'Criar tarefa'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
