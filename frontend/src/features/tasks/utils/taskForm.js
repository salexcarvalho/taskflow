import { formatChecklistForTextarea, parseChecklistTextarea } from './checklist'

export const taskFormDefaultValues = {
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
}

function parseOptionalInteger(value) {
  return value ? Number.parseInt(value, 10) : null
}

function buildBaseTaskPayload(data, selectedWatcherIds) {
  const normalizedTags = data.tags
    ? data.tags.split(',').map((tag) => tag.trim()).filter(Boolean)
    : []

  return {
    title: data.title,
    description: data.description || null,
    project_id: parseOptionalInteger(data.project_id),
    parent_task_id: parseOptionalInteger(data.parent_task_id),
    assignee_id: parseOptionalInteger(data.assignee_id),
    priority: data.priority || 'medium',
    status: data.status || 'backlog',
    start_date: data.start_date || null,
    due_date: data.due_date || null,
    estimated_time_minutes: data.estimated_time_minutes ? Number(data.estimated_time_minutes) : null,
    actual_time_minutes: data.actual_time_minutes ? Number(data.actual_time_minutes) : null,
    is_blocked: Boolean(data.is_blocked),
    tags: normalizedTags,
    checklist: parseChecklistTextarea(data.checklist),
    watcher_user_ids: selectedWatcherIds,
  }
}

export function buildTaskFormValues(task = null) {
  if (!task) {
    return { ...taskFormDefaultValues }
  }

  return {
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
  }
}

export function buildCreateTaskPayload(data, selectedWatcherIds) {
  return {
    ...buildBaseTaskPayload(data, selectedWatcherIds),
    board_id: Number.parseInt(data.board_id, 10),
  }
}

export function buildUpdateTaskPayload(data, selectedWatcherIds) {
  return buildBaseTaskPayload(data, selectedWatcherIds)
}
