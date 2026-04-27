import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import * as aiApi from '../api/ai'
import * as boardsApi from '../api/boards'
import * as projectsApi from '../api/projects'
import * as tasksApi from '../api/tasks'
import * as workspacesApi from '../api/workspaces'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import AiFieldAssistButton from '../components/ai/AiFieldAssistButton'
import { Card, Button } from '../components/ui'
import { TaskCard, TaskRow } from '../components/tasks'
import { taskStatusOptions } from '../constants/taskMeta'

function normalizeChecklistItem(item) {
  if (typeof item === 'string') {
    const title = item.trim()
    return title ? { title, estimated_minutes: null, completed: false } : null
  }

  if (!item || typeof item !== 'object') {
    return null
  }

  const title = String(item.title || item.description || '').trim()
  if (!title) {
    return null
  }

  const estimatedMinutes = Number(item.estimated_minutes)

  return {
    title,
    description: item.description ? String(item.description).trim() : null,
    estimated_minutes: Number.isFinite(estimatedMinutes) ? estimatedMinutes : null,
    completed: Boolean(item.completed || item.done),
  }
}

function extractChecklistMinutes(line) {
  const pipePattern = /^(.*)\|\s*(\d+)\s*min(?:utos?)?$/i
  const parenthesisPattern = /^(.*)\((\d+)\s*min(?:utos?)?\)$/i
  const pipeMatch = pipePattern.exec(line)
  if (pipeMatch) {
    return {
      title: pipeMatch[1].trim(),
      estimated_minutes: Number.parseInt(pipeMatch[2], 10),
    }
  }

  const parenthesisMatch = parenthesisPattern.exec(line)
  if (parenthesisMatch) {
    return {
      title: parenthesisMatch[1].trim(),
      estimated_minutes: Number.parseInt(parenthesisMatch[2], 10),
    }
  }

  return null
}

function formatChecklistForTextarea(items) {
  if (!Array.isArray(items)) {
    return ''
  }

  return items
    .map((item) => normalizeChecklistItem(item))
    .filter(Boolean)
    .map((item) => (item.estimated_minutes ? `${item.title} | ${item.estimated_minutes} min` : item.title))
    .join('\n')
}

function parseChecklistTextarea(value) {
  return String(value || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parsed = extractChecklistMinutes(line)
      if (!parsed) {
        return {
          title: line,
          estimated_minutes: null,
          completed: false,
        }
      }

      return {
        title: parsed.title || line,
        estimated_minutes: Number.isInteger(parsed.estimated_minutes) ? parsed.estimated_minutes : null,
        completed: false,
      }
    })
}

function sumChecklistMinutes(items) {
  return items.reduce((total, item) => total + (Number.isFinite(item.estimated_minutes) ? item.estimated_minutes : 0), 0)
}

function getMemberDisplayName(member) {
  return member?.user_name || member?.user_email || `Usuário #${member?.user_id}`
}

export default function TasksPage() {
  const [showModal, setShowModal] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [search, setSearch] = useState('')
  const [aiFeedback, setAiFeedback] = useState('')
  const [aiNextActions, setAiNextActions] = useState([])
  const [selectedWatcherIds, setSelectedWatcherIds] = useState([])
  const [watcherQuery, setWatcherQuery] = useState('')
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    watch,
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

  const breakdownMutation = useMutation({
    mutationFn: ({ title, objective }) => aiApi.generateTaskBreakdown({
      workspaceId: activeWorkspaceId,
      title,
      objective,
    }),
    onSuccess: (payload) => {
      const subtasks = Array.isArray(payload?.subtasks) ? payload.subtasks.map(normalizeChecklistItem).filter(Boolean) : []
      const checklistValue = formatChecklistForTextarea(subtasks)
      const suggestedMinutes = sumChecklistMinutes(subtasks)
      let feedbackMessage = 'IA respondeu sem subtarefas válidas.'

      if (checklistValue) {
        setValue('checklist', checklistValue, { shouldDirty: true })
        feedbackMessage = 'Checklist sugerido pela IA aplicado ao formulário.'
      }

      if (suggestedMinutes > 0) {
        setValue('estimated_time_minutes', suggestedMinutes, { shouldDirty: true })
        feedbackMessage = `${feedbackMessage} Tempo estimado sugerido: ${suggestedMinutes} min.`
      }

      setAiFeedback(subtasks.length ? feedbackMessage : 'IA respondeu sem subtarefas válidas.')
    },
    onError: (error) => {
      setAiFeedback(error?.response?.data?.detail || error?.message || 'Não foi possível quebrar a tarefa com IA.')
    },
  })

  const nextActionMutation = useMutation({
    mutationFn: (taskId) => aiApi.generateNextAction({ workspaceId: activeWorkspaceId, taskId }),
    onSuccess: (payload) => {
      const nextActions = Array.isArray(payload?.next_actions) ? payload.next_actions : []
      setAiNextActions(nextActions)
      setAiFeedback(nextActions.length ? 'Próximas ações geradas pela IA.' : 'IA respondeu sem próximas ações válidas.')
    },
    onError: (error) => {
      setAiFeedback(error?.response?.data?.detail || error?.message || 'Não foi possível gerar a próxima ação com IA.')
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
  const activeMembers = useMemo(
    () => workspaceMembers
      .filter((member) => member.status === 'active')
      .sort((left, right) => getMemberDisplayName(left).localeCompare(getMemberDisplayName(right), 'pt-BR')),
    [workspaceMembers],
  )
  const watcherMemberById = useMemo(
    () => new Map(activeMembers.map((member) => [member.user_id, member])),
    [activeMembers],
  )
  const watcherSuggestions = useMemo(() => {
    const available = activeMembers.filter((member) => !selectedWatcherIds.includes(member.user_id))
    const normalizedQuery = watcherQuery.trim().toLowerCase()
    if (!normalizedQuery) {
      return available.slice(0, 6)
    }

    return available
      .filter((member) => {
        const label = getMemberDisplayName(member).toLowerCase()
        const email = String(member.user_email || '').toLowerCase()
        return label.includes(normalizedQuery) || email.includes(normalizedQuery)
      })
      .slice(0, 6)
  }, [activeMembers, selectedWatcherIds, watcherQuery])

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
    const normalizedChecklist = parseChecklistTextarea(data.checklist)
    const normalizedWatchers = selectedWatcherIds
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
    setAiFeedback('')
    setAiNextActions([])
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
    })
    setSelectedWatcherIds([])
    setWatcherQuery('')
    setShowModal(true)
  }

  const openEditModal = (task) => {
    setEditingTask(task)
    setAiFeedback('')
    setAiNextActions([])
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
      checklist: formatChecklistForTextarea(task.checklist),
    })
    setSelectedWatcherIds(
      Array.isArray(task.watcher_user_ids)
        ? task.watcher_user_ids
          .map((value) => Number.parseInt(String(value), 10))
          .filter((value) => Number.isInteger(value))
        : [],
    )
    setWatcherQuery('')
    setShowModal(true)
  }

  const addWatcher = (member) => {
    if (!member?.user_id) return
    setSelectedWatcherIds((current) => (current.includes(member.user_id) ? current : [...current, member.user_id]))
    setWatcherQuery('')
  }

  const removeWatcher = (userId) => {
    setSelectedWatcherIds((current) => current.filter((value) => value !== userId))
  }

  const handleAddWatcher = () => {
    const normalizedQuery = watcherQuery.trim().toLowerCase()
    const exactMatch = activeMembers.find((member) => {
      const label = getMemberDisplayName(member).toLowerCase()
      const email = String(member.user_email || '').toLowerCase()
      return label === normalizedQuery || email === normalizedQuery
    })

    if (exactMatch) {
      addWatcher(exactMatch)
      return
    }

    if (watcherSuggestions.length > 0) {
      addWatcher(watcherSuggestions[0])
    }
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

  const handleGenerateBreakdown = () => {
    const title = String(watch('title') || '').trim()
    const objective = String(watch('description') || '').trim()
    if (!title || !objective || !activeWorkspaceId) {
      setAiFeedback('Informe título e descrição antes de usar a quebra automática por IA.')
      return
    }
    setAiFeedback('')
    breakdownMutation.mutate({ title, objective })
  }

  const handleGenerateNextAction = () => {
    if (!editingTask?.id || !activeWorkspaceId) {
      setAiFeedback('Salve a tarefa primeiro para gerar próxima ação por IA.')
      return
    }
    setAiFeedback('')
    nextActionMutation.mutate(editingTask.id)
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
            className="dialog-panel max-h-[92vh] w-full max-w-5xl overflow-y-auto"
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
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor="task-title" className="block text-sm font-semibold text-slate-700">
                    Título
                  </label>
                  <AiFieldAssistButton
                    workspaceId={activeWorkspaceId}
                    resourceType="task"
                    targetField="title"
                    getValues={getValues}
                    setValue={setValue}
                    onFeedback={setAiFeedback}
                  />
                </div>
                <input
                  id="task-title"
                  className="input"
                  placeholder="Ex.: Revisar backlog da sprint..."
                  {...register('title', { required: 'Título é obrigatório.' })}
                />
                {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor="task-description" className="block text-sm font-semibold text-slate-700">
                    Descrição
                  </label>
                  <AiFieldAssistButton
                    workspaceId={activeWorkspaceId}
                    resourceType="task"
                    targetField="description"
                    getValues={getValues}
                    setValue={setValue}
                    onFeedback={setAiFeedback}
                  />
                </div>
                <textarea
                  id="task-description"
                  rows={3}
                  className="input"
                  placeholder="Contexto da tarefa..."
                  {...register('description')}
                />
              </div>

              <Card className="border border-dashed border-teal-200 bg-teal-50/60">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-teal-900">Assistente de IA</p>
                    <p className="mt-1 text-xs text-teal-800">
                      Quebre tarefa em checklist acionável e, ao editar uma tarefa existente, gere a próxima ação recomendada.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" onClick={handleGenerateBreakdown} disabled={breakdownMutation.isPending || !activeWorkspaceId}>
                      {breakdownMutation.isPending ? 'Quebrando...' : 'Quebrar com IA'}
                    </Button>
                    {editingTask ? (
                      <Button type="button" onClick={handleGenerateNextAction} disabled={nextActionMutation.isPending || !activeWorkspaceId}>
                        {nextActionMutation.isPending ? 'Gerando...' : 'Próxima ação IA'}
                      </Button>
                    ) : null}
                  </div>
                </div>

                {aiFeedback ? (
                  <p className={`mt-3 text-sm ${aiFeedback.includes('não foi') || aiFeedback.includes('Informe') || aiFeedback.includes('Salve') ? 'text-rose-700' : 'text-teal-800'}`}>
                    {aiFeedback}
                  </p>
                ) : null}

                {aiNextActions.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {aiNextActions.map((action, index) => (
                      <div key={`${action.description}-${index}`} className="rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm text-slate-700">
                        <p className="font-semibold text-slate-900">{action.description}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {action.priority ? `Prioridade ${action.priority}` : 'Prioridade não informada'}
                          {action.estimated_minutes ? ` • ${action.estimated_minutes} min` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </Card>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <div>
                  <label htmlFor="task-board" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Produto / Board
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
                    Tarefa pai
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
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
                  {activeMembers.map((member) => (
                      <option key={member.user_id} value={member.user_id}>
                        {getMemberDisplayName(member)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div>
                  <label htmlFor="task-tags" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Tags (separadas por vírgula)
                  </label>
                  <input id="task-tags" className="input" placeholder="frontend, sprint, urgente" {...register('tags')} />
                </div>

                <div className="rounded-xl border border-slate-200 px-3 py-3">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label htmlFor="task-watchers" className="block text-sm font-semibold text-slate-700">
                      Observadores
                    </label>
                    <span className="text-xs text-slate-500">Pesquise por nome ou e-mail</span>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="task-watchers"
                      className="input"
                      placeholder="Ex.: Acme Admin"
                      value={watcherQuery}
                      onChange={(event) => setWatcherQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          handleAddWatcher()
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleAddWatcher}
                      disabled={!watcherQuery.trim() && watcherSuggestions.length === 0}
                    >
                      Adicionar
                    </Button>
                  </div>

                  {watcherSuggestions.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {watcherSuggestions.map((member) => (
                        <button
                          key={member.user_id}
                          type="button"
                          onClick={() => addWatcher(member)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
                        >
                          {getMemberDisplayName(member)}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {selectedWatcherIds.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedWatcherIds.map((userId) => {
                        const member = watcherMemberById.get(userId)
                        return (
                          <button
                            key={userId}
                            type="button"
                            onClick={() => removeWatcher(userId)}
                            className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          >
                            {member ? getMemberDisplayName(member) : `Usuário #${userId}`} ×
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">Nenhum observador selecionado.</p>
                  )}
                </div>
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
