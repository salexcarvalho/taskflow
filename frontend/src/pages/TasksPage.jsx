import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import * as projectsApi from '../api/projects'
import * as tasksApi from '../api/tasks'
import * as workspacesApi from '../api/workspaces'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { Card, Button } from '../components/ui'
import { TaskCard, TaskRow } from '../components/tasks'
import { taskStatusOptions } from '../constants/taskMeta'

export default function TasksPage() {
  const [showModal, setShowModal] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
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
      parent_task_id: '',
      priority: 'medium',
      start_date: '',
      due_date: '',
      estimated_time_minutes: '',
      actual_time_minutes: '',
      is_blocked: false,
      tags: '',
      checklist: '',
      watcher_user_ids: '',
      assignee_id: '',
      status: 'backlog',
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

  const { data: workspaceMembers = [] } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'members-for-task-form'],
    queryFn: async () => {
      try {
        return await workspacesApi.getWorkspaceMembers(activeWorkspaceId)
      } catch {
        return []
      }
    },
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

  const updateMutation = useMutation({
    mutationFn: ({ taskId, payload }) => tasksApi.updateTask(taskId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      setShowModal(false)
      setEditingTask(null)
      reset()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: tasksApi.deleteTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })

  const quickStatusMutation = useMutation({
    mutationFn: ({ taskId, status }) => tasksApi.updateTask(taskId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['board'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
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
    const normalizedTags = data.tags
      ? data.tags.split(',').map((tag) => tag.trim()).filter(Boolean)
      : []
    const normalizedChecklist = data.checklist
      ? data.checklist.split('\n').map((item) => item.trim()).filter(Boolean)
      : []
    const normalizedWatchers = data.watcher_user_ids
      ? data.watcher_user_ids
        .split(',')
        .map((value) => Number.parseInt(value.trim(), 10))
        .filter((value) => Number.isInteger(value))
      : []
    const assigneeId = data.assignee_id ? Number.parseInt(data.assignee_id, 10) : null
    const parentTaskId = data.parent_task_id ? Number.parseInt(data.parent_task_id, 10) : null

    if (editingTask) {
      updateMutation.mutate({
        taskId: editingTask.id,
        payload: {
          title: data.title,
          description: data.description || null,
          project_id: Number.parseInt(data.project_id, 10),
          parent_task_id: parentTaskId,
          priority: data.priority || 'medium',
          status: data.status || 'backlog',
          start_date: data.start_date || null,
          assignee_id: assigneeId,
          due_date: data.due_date || null,
          estimated_time_minutes: data.estimated_time_minutes ? Number(data.estimated_time_minutes) : null,
          actual_time_minutes: data.actual_time_minutes ? Number(data.actual_time_minutes) : null,
          is_blocked: Boolean(data.is_blocked),
          tags: normalizedTags,
          checklist: normalizedChecklist,
          watcher_user_ids: normalizedWatchers,
        },
      })
      return
    }

    createMutation.mutate({
      title: data.title,
      description: data.description || null,
      board_id: Number.parseInt(data.board_id, 10),
      project_id: Number.parseInt(data.project_id, 10),
      parent_task_id: parentTaskId,
      assignee_id: assigneeId,
      priority: data.priority || 'medium',
      status: data.status || 'backlog',
      start_date: data.start_date || null,
      due_date: data.due_date || null,
      estimated_time_minutes: data.estimated_time_minutes ? Number(data.estimated_time_minutes) : null,
      actual_time_minutes: data.actual_time_minutes ? Number(data.actual_time_minutes) : null,
      is_blocked: Boolean(data.is_blocked),
      tags: normalizedTags,
      checklist: normalizedChecklist,
      watcher_user_ids: normalizedWatchers,
    })
  }

  const openCreateModal = () => {
    setEditingTask(null)
    reset({
      title: '',
      description: '',
      board_id: '',
      project_id: '',
      parent_task_id: '',
      assignee_id: '',
      priority: 'medium',
      status: 'backlog',
      start_date: '',
      due_date: '',
      estimated_time_minutes: '',
      actual_time_minutes: '',
      is_blocked: false,
      tags: '',
      checklist: '',
      watcher_user_ids: '',
    })
    setShowModal(true)
  }

  const openEditModal = (task) => {
    setEditingTask(task)
    reset({
      title: task.title || '',
      description: task.description || '',
      board_id: String(task.board_id || ''),
      project_id: String(task.project_id || ''),
      parent_task_id: task.parent_task_id ? String(task.parent_task_id) : '',
      assignee_id: task.assignee_id ? String(task.assignee_id) : '',
      priority: task.priority || 'medium',
      status: task.status || 'backlog',
      start_date: task.start_date || '',
      due_date: task.due_date || '',
      estimated_time_minutes: task.estimated_time_minutes ?? '',
      actual_time_minutes: task.actual_time_minutes ?? '',
      is_blocked: Boolean(task.is_blocked),
      tags: Array.isArray(task.tags) ? task.tags.join(', ') : '',
      checklist: Array.isArray(task.checklist) ? task.checklist.join('\n') : '',
      watcher_user_ids: Array.isArray(task.watcher_user_ids) ? task.watcher_user_ids.join(', ') : '',
    })
    setShowModal(true)
  }

  const handleQuickStatus = (task, nextStatus) => {
    if (!task?.id) return
    if (task.status === nextStatus) return
    quickStatusMutation.mutate({ taskId: task.id, status: nextStatus })
  }

  const handleDeleteTask = (task) => {
    const confirmed = window.confirm(`Excluir a tarefa "${task.title}"?`)
    if (!confirmed) return
    deleteMutation.mutate(task.id)
  }

  return (
    <div className="flex flex-col gap-6">
      <Card soft className="page-hero flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Deep Work Mode</p>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Gestão de Fluxo</h1>
          <p className="text-slate-600">
            <span className="tabular-nums font-semibold">{tasksData?.total || 0}</span> tarefas no workspace.
          </p>
        </div>

        <div className="field-toolbar w-full sm:w-auto">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="input field-grow rounded-full bg-[color:var(--bg-elevated)] sm:w-72"
            placeholder="Buscar tarefa..."
            aria-label="Buscar tarefa"
          />
          <Button type="button" onClick={openCreateModal}>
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
        <section className="flex flex-col gap-4" aria-label="Lista de tarefas">
          <Card className="task-list-shell hidden md:block">
            <div className="task-list-summary">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[color:var(--text-muted)]">
                  Lista priorizada
                </p>
                <p className="text-sm font-semibold text-[color:var(--text-primary)]">
                  Mostrando {filteredTasks.length} de {tasksData?.total || filteredTasks.length} tarefas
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
                      onToggleFavorite={(item) =>
                        toggleFavorite({
                          id: item.id,
                          type: 'task',
                          label: item.title,
                          path: '/tasks',
                        })
                      }
                      onStartFocus={(taskId) => navigate(`/focus?task=${taskId}`)}
                      onEdit={openEditModal}
                      onDelete={handleDeleteTask}
                      onQuickStatus={handleQuickStatus}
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
                onToggleFavorite={(item) =>
                  toggleFavorite({
                    id: item.id,
                    type: 'task',
                    label: item.title,
                    path: '/tasks',
                  })
                }
                onStartFocus={(taskId) => navigate(`/focus?task=${taskId}`)}
                onEdit={openEditModal}
                onDelete={handleDeleteTask}
                onQuickStatus={handleQuickStatus}
              />
            ))}
          </div>
        </section>
      )}

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md" onClick={() => setShowModal(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
            className="dialog-panel max-h-[92vh] w-full max-w-3xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
              <h2 id="task-modal-title" className="text-2xl font-heading font-semibold text-slate-900">
                {editingTask ? 'Editar tarefa' : 'Nova tarefa'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Fechar modal de nova tarefa"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--border)] text-lg text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
              {createMutation.error || updateMutation.error ? (
                <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Não foi possível salvar a tarefa. Revise os campos e tente novamente.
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
                  disabled={Boolean(editingTask)}
                  {...register('board_id', {
                    required: editingTask ? false : 'Selecione um board.',
                  })}
                >
                  <option value="">Selecione um board</option>
                  {boards.map((board) => (
                    <option key={board.id} value={board.id}>
                      {board.name}
                    </option>
                  ))}
                </select>
                {errors.board_id ? <p className="mt-1 text-sm text-rose-600">{errors.board_id.message}</p> : null}
                {editingTask ? <p className="mt-1 text-xs text-slate-500">Board não pode ser alterado nesta versão.</p> : null}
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

              <div>
                <label htmlFor="task-parent" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Tarefa pai (subtask)
                </label>
                <select id="task-parent" className="input" {...register('parent_task_id')}>
                  <option value="">Sem tarefa pai</option>
                  {(tasksData?.items || [])
                    .filter((task) => !editingTask || task.id !== editingTask.id)
                    .slice(0, 120)
                    .map((task) => (
                      <option key={task.id} value={task.id}>{task.title}</option>
                    ))}
                </select>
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
                  <label htmlFor="task-status" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Status
                  </label>
                  <select id="task-status" className="input" {...register('status')}>
                    {taskStatusOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-start-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Início
                  </label>
                  <input id="task-start-date" type="date" className="input" {...register('start_date')} />
                </div>

                <div>
                  <label htmlFor="task-due-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Prazo
                  </label>
                  <input id="task-due-date" type="date" className="input" {...register('due_date')} />
                </div>

                <div>
                  <label htmlFor="task-estimated" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Tempo estimado (min)
                  </label>
                  <input id="task-estimated" type="number" min="0" className="input" {...register('estimated_time_minutes')} />
                </div>

                <div>
                  <label htmlFor="task-actual" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Tempo real (min)
                  </label>
                  <input id="task-actual" type="number" min="0" className="input" {...register('actual_time_minutes')} />
                </div>
              </div>

              <div>
                <label htmlFor="task-assignee" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Responsável
                </label>
                <select id="task-assignee" className="input" {...register('assignee_id')}>
                  <option value="">Não atribuído</option>
                  {workspaceMembers
                    .filter((member) => member.status === 'active')
                    .map((member) => (
                      <option key={member.user_id} value={member.user_id}>
                        {member.user_name || member.user_email || `Usuário #${member.user_id}`}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label htmlFor="task-tags" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Tags (separadas por vírgula)
                </label>
                <input id="task-tags" className="input" placeholder="frontend, sprint, urgente" {...register('tags')} />
              </div>

              <div>
                <label htmlFor="task-watchers" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Observadores (IDs separados por vírgula)
                </label>
                <input id="task-watchers" className="input" placeholder="12, 19, 24" {...register('watcher_user_ids')} />
              </div>

              <div>
                <label htmlFor="task-checklist" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Checklist (um item por linha)
                </label>
                <textarea id="task-checklist" rows={4} className="input" placeholder={'Definir escopo\nImplementar\nValidar'} {...register('checklist')} />
              </div>

              <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <span className="text-sm font-semibold text-slate-700">Tarefa bloqueada</span>
                <input type="checkbox" {...register('is_blocked')} />
              </label>

              <div className="mt-2 flex flex-col-reverse gap-2 border-t border-[color:var(--border)] pt-4 sm:flex-row sm:justify-end">
                <Button type="button" onClick={() => setShowModal(false)} variant="secondary">
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Salvando...'
                    : (editingTask ? 'Salvar alterações' : 'Criar tarefa')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
