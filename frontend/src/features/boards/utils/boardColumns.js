export function sortColumns(columns = []) {
  return [...columns]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((column) => ({
      ...column,
      tasks: [...(column.tasks || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    }))
}

export function applyTaskMove(columns, meta, targetColumnId, targetIndex) {
  const next = columns.map((column) => ({ ...column, tasks: [...(column.tasks || [])] }))
  const source = next.find((column) => column.id === meta.columnId)
  const destination = next.find((column) => column.id === targetColumnId)

  if (!source || !destination) return null

  const sourceIndex = source.tasks.findIndex((task) => task.id === meta.taskId)
  if (sourceIndex < 0) return null

  let insertIndex = Math.max(0, Math.min(targetIndex, destination.tasks.length))
  if (meta.columnId === targetColumnId && sourceIndex < insertIndex) insertIndex -= 1
  if (meta.columnId === targetColumnId && sourceIndex === insertIndex) return null

  const [task] = source.tasks.splice(sourceIndex, 1)
  if (!task) return null

  destination.tasks.splice(insertIndex, 0, {
    ...task,
    column_id: targetColumnId,
    status: destination.status || task.status,
  })

  return { columns: next, insertIndex }
}

export function readDragPayload(event, dragMeta) {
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