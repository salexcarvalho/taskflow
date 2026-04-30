import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import * as tasksApi from '../api/tasks'
import { useUI } from '../context/UIContext'
import { Card } from '../components/ui'
import AddColumnCard from '../features/boards/components/AddColumnCard'
import BoardColumns from '../features/boards/components/BoardColumns'
import BoardHeader from '../features/boards/components/BoardHeader'
import BoardNotFound from '../features/boards/components/BoardNotFound'
import { applyTaskMove, readDragPayload, sortColumns } from '../features/boards/utils/boardColumns'

const defaultColumnDraft = {
  name: '',
  status: 'open',
  color: '#6B7280',
}

export default function BoardPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toggleFavorite, isFavorite } = useUI()
  const [localColumns, setLocalColumns] = useState([])
  const [dragMeta, setDragMeta] = useState(null)
  const [dropHint, setDropHint] = useState(null)
  const [columnDraft, setColumnDraft] = useState(defaultColumnDraft)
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
      tasksApi.moveTask(taskId, { column_id: columnId, position }),
    onError: (_error, variables) => {
      if (variables?.previousColumns) setLocalColumns(variables.previousColumns)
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
      setColumnDraft(defaultColumnDraft)
      queryClient.invalidateQueries({ queryKey: ['board', id] })
    },
    onError: (error) => {
      setColumnFeedback(error?.response?.data?.detail || error?.message || 'Não foi possível adicionar a coluna.')
    },
  })

  const totalTasks = useMemo(
    () => localColumns.reduce((acc, column) => acc + (column.tasks?.length || 0), 0),
    [localColumns],
  )

  const performMove = (event, targetColumnId, targetIndex) => {
    event.preventDefault()
    event.stopPropagation()

    const meta = readDragPayload(event, dragMeta)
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
    setDropHint(null)
    setDragMeta(null)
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

  const handleStartDrag = (event, taskId, columnId) => {
    const payload = { taskId, columnId }
    setDragMeta(payload)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', JSON.stringify(payload))
  }

  const handleDragOverTask = (event, columnId, index) => {
    event.preventDefault()
    event.stopPropagation()
    setDropHint({ columnId, index })
  }

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando board...</p>
      </Card>
    )
  }

  if (!board) return <BoardNotFound />

  return (
    <div className="space-y-6">
      <BoardHeader
        board={board}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
        totalColumns={localColumns.length || 0}
        totalTasks={totalTasks}
      />

      <AddColumnCard
        columnDraft={columnDraft}
        columnFeedback={columnFeedback}
        isPending={addColumnMutation.isPending}
        onChangeDraft={(patch) => setColumnDraft((current) => ({ ...current, ...patch }))}
        onSubmit={handleCreateColumn}
      />

      <BoardColumns
        columns={localColumns}
        dragMeta={dragMeta}
        dropHint={dropHint}
        isFavorite={isFavorite}
        onDragEnd={() => {
          setDragMeta(null)
          setDropHint(null)
        }}
        onDragOverTask={handleDragOverTask}
        onDropTask={performMove}
        onStartDrag={handleStartDrag}
        onStartFocus={(taskId) => navigate(`/focus?task=${taskId}`)}
        onToggleFavorite={toggleFavorite}
        setDropHint={setDropHint}
      />
    </div>
  )
}