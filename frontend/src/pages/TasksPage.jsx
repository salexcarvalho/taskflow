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
import { Button } from '../components/ui'
import TaskFormModal from '../features/tasks/components/TaskFormModal'
import TasksListSection from '../features/tasks/components/TasksListSection'
import { getMemberDisplayName } from '../features/tasks/utils/checklist'
import {
  buildCreateTaskPayload,
  buildTaskFormValues,
  buildUpdateTaskPayload,
  taskFormDefaultValues,
} from '../features/tasks/utils/taskForm'
import useTaskAiAssist from '../features/tasks/hooks/useTaskAiAssist'
import useTaskWatchers from '../features/tasks/hooks/useTaskWatchers'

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
    getValues,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: taskFormDefaultValues,
  })
  const {
    aiFeedback,
    aiNextActions,
    breakdownMutation,
    generateBreakdown,
    generateNextAction,
    nextActionMutation,
    resetAiAssist,
    setAiFeedback,
  } = useTaskAiAssist({ activeWorkspaceId, setValue, watch })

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
      queryClient.invalidateQueries({ queryKey: ['board'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setShowModal(false)
      reset()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ taskId, payload }) => tasksApi.updateTask(taskId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['board'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      setShowModal(false)
      setEditingTask(null)
      reset()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: tasksApi.deleteTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['board'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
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
  const activeMembers = useMemo(
    () => workspaceMembers
      .filter((member) => member.status === 'active')
      .sort((left, right) => getMemberDisplayName(left).localeCompare(getMemberDisplayName(right), 'pt-BR')),
    [workspaceMembers],
  )
  const {
    addWatcher,
    addWatcherByQuery,
    removeWatcher,
    resetWatchers,
    selectedWatcherIds,
    setWatcherQuery,
    watcherMemberById,
    watcherQuery,
    watcherSuggestions,
  } = useTaskWatchers(activeMembers)

  const filteredTasks = useMemo(() => {
    const base = tasksData?.items || []
    if (!search) return base
    const searchTerm = search.toLowerCase()
    return base.filter((task) =>
      String(task.title || '').toLowerCase().includes(searchTerm)
    )
  }, [tasksData?.items, search])

  const onSubmit = (data) => {
    if (editingTask) {
      updateMutation.mutate({
        taskId: editingTask.id,
        payload: buildUpdateTaskPayload(data, selectedWatcherIds),
      })
      return
    }

    createMutation.mutate(buildCreateTaskPayload(data, selectedWatcherIds))
  }

  const openCreateModal = () => {
    setEditingTask(null)
    resetAiAssist()
    reset(buildTaskFormValues())
    resetWatchers()
    setShowModal(true)
  }

  const openEditModal = (task) => {
    setEditingTask(task)
    resetAiAssist()
    reset(buildTaskFormValues(task))
    resetWatchers(task.watcher_user_ids)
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-slate-900">Tarefas</h1>
          <p className="text-sm text-slate-600">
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
      </div>

      <TasksListSection
        boardById={boardById}
        filteredTasks={filteredTasks}
        isFavorite={isFavorite}
        isLoading={isLoading}
        onDelete={handleDeleteTask}
        onEdit={openEditModal}
        onQuickStatus={handleQuickStatus}
        onStartFocus={(taskId) => navigate(`/focus?task=${taskId}`)}
        onToggleFavorite={(item) =>
          toggleFavorite({
            id: item.id,
            type: 'task',
            label: item.title,
            path: '/tasks',
          })
        }
        projectById={projectById}
        total={tasksData?.total || filteredTasks.length}
      />

      {showModal ? (
        <TaskFormModal
          activeMembers={activeMembers}
          activeWorkspaceId={activeWorkspaceId}
          aiFeedback={aiFeedback}
          aiNextActions={aiNextActions}
          boards={boards}
          breakdownMutation={breakdownMutation}
          createMutation={createMutation}
          editingTask={editingTask}
          errors={errors}
          getValues={getValues}
          nextActionMutation={nextActionMutation}
          onAiFeedback={setAiFeedback}
          onAddWatcher={addWatcher}
          onAddWatcherByQuery={addWatcherByQuery}
          onClose={() => setShowModal(false)}
          onGenerateBreakdown={generateBreakdown}
          onGenerateNextAction={() => generateNextAction(editingTask?.id)}
          onRemoveWatcher={removeWatcher}
          onSubmit={handleSubmit(onSubmit)}
          onWatcherQueryChange={setWatcherQuery}
          projects={projects}
          register={register}
          selectedWatcherIds={selectedWatcherIds}
          setValue={setValue}
          tasks={tasksData?.items || []}
          updateMutation={updateMutation}
          watcherMemberById={watcherMemberById}
          watcherQuery={watcherQuery}
          watcherSuggestions={watcherSuggestions}
        />
      ) : null}
    </div>
  )
}
