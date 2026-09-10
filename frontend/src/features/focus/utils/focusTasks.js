import { executableTaskStatuses } from '../../../constants/taskMeta'

const priorityRank = { critical: 5, urgent: 4, high: 3, medium: 2, low: 1 }

function sortByPriority(left, right) {
  return (priorityRank[right.priority] || 0) - (priorityRank[left.priority] || 0)
}

export function getSelectableTasks(tasksData, allTasksData) {
  const items = (tasksData?.items || []).filter((task) => executableTaskStatuses.includes(task.status))
  if (items.length > 0) return [...items].sort(sortByPriority)

  return (allTasksData?.items || [])
    .filter((task) => executableTaskStatuses.includes(task.status))
    .sort(sortByPriority)
}