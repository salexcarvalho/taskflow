import { useMemo, useState } from 'react'
import { getMemberDisplayName } from '../utils/checklist'

function normalizeWatcherIds(watcherIds) {
  return Array.isArray(watcherIds)
    ? watcherIds
      .map((value) => Number.parseInt(String(value), 10))
      .filter((value) => Number.isInteger(value))
    : []
}

export default function useTaskWatchers(activeMembers) {
  const [selectedWatcherIds, setSelectedWatcherIds] = useState([])
  const [watcherQuery, setWatcherQuery] = useState('')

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

  const addWatcher = (member) => {
    if (!member?.user_id) return
    setSelectedWatcherIds((current) => (current.includes(member.user_id) ? current : [...current, member.user_id]))
    setWatcherQuery('')
  }

  const removeWatcher = (userId) => {
    setSelectedWatcherIds((current) => current.filter((value) => value !== userId))
  }

  const addWatcherByQuery = () => {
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

  const resetWatchers = (watcherIds = []) => {
    setSelectedWatcherIds(normalizeWatcherIds(watcherIds))
    setWatcherQuery('')
  }

  return {
    addWatcher,
    addWatcherByQuery,
    removeWatcher,
    resetWatchers,
    selectedWatcherIds,
    setWatcherQuery,
    watcherMemberById,
    watcherQuery,
    watcherSuggestions,
  }
}