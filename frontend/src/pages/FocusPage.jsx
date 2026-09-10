import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as focusApi from '../api/focus'
import * as tasksApi from '../api/tasks'
import * as aiApi from '../api/ai'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { Card } from '../components/ui'
import ActiveFocusSession from '../features/focus/components/ActiveFocusSession'
import FocusEmptyState from '../features/focus/components/FocusEmptyState'
import { getSelectableTasks } from '../features/focus/utils/focusTasks'
import { calculateElapsed, getFocusSuggestion } from '../features/focus/utils/focusTime'

export default function FocusPage() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [showTaskSelect, setShowTaskSelect] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [alertMessage, setAlertMessage] = useState('')
  const [alert30Sent, setAlert30Sent] = useState(false)
  const [alert60Sent, setAlert60Sent] = useState(false)
  const [taskAutoStarted, setTaskAutoStarted] = useState(false)
  const { user, activeWorkspaceId } = useAuth()
  const { preferences } = useUI()
  const cleanMode = searchParams.get('clean') === '1'
  const hideSidebar = searchParams.get('hideSidebar') === '1'
  const hideReader = searchParams.get('hideReader') === '1'
  const alertAudioRef = useRef(null)
  const selectedTaskId = Number(searchParams.get('task')) || null

  const setCleanMode = (enabled) => {
    const next = new URLSearchParams(searchParams)
    if (enabled) next.set('clean', '1')
    else next.delete('clean')
    setSearchParams(next, { replace: true })
  }

  const setFocusVisibility = (key, enabled) => {
    const next = new URLSearchParams(searchParams)
    if (enabled) next.set(key, '1')
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const { data: activeSession, isLoading } = useQuery({
    queryKey: ['focus', 'active'],
    queryFn: focusApi.getActiveFocusSession,
    refetchInterval: 1000,
  })

  const { data: tasksData } = useQuery({
    queryKey: ['tasks', 'focus-select'],
    queryFn: () => tasksApi.getTasks({ limit: 60 }),
    enabled: showTaskSelect,
  })

  const { data: aiPriorities = [] } = useQuery({
    queryKey: ['ai', 'focus-priority', activeWorkspaceId, user?.id],
    queryFn: () => aiApi.getTodayPriorities(activeWorkspaceId, user?.id),
    enabled: Boolean(activeWorkspaceId && user?.id),
  })

  const { data: allTasksData } = useQuery({
    queryKey: ['tasks', 'focus-autostart'],
    queryFn: () => tasksApi.getTasks({ limit: 100 }),
    enabled: Boolean(selectedTaskId && !activeSession),
  })

  const { data: activeTask } = useQuery({
    queryKey: ['focus', 'task', activeSession?.task_id],
    queryFn: () => tasksApi.getTask(activeSession.task_id),
    enabled: Boolean(activeSession?.task_id),
  })

  const startMutation = useMutation({
    mutationFn: focusApi.startFocusSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus', 'active'] })
      setShowTaskSelect(false)
      setAlert30Sent(false)
      setAlert60Sent(false)
    },
  })

  const pauseMutation = useMutation({
    mutationFn: focusApi.pauseFocusSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['focus', 'active'] }),
  })

  const resumeMutation = useMutation({
    mutationFn: focusApi.resumeFocusSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['focus', 'active'] }),
  })

  const finishMutation = useMutation({
    mutationFn: focusApi.finishFocusSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus', 'active'] })
      setElapsed(0)
      setAlert30Sent(false)
      setAlert60Sent(false)
      setAlertMessage('Sessão concluída com sucesso.')
      playAlertSound()
    },
  })

  const cancelMutation = useMutation({
    mutationFn: focusApi.cancelFocusSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus', 'active'] })
      setElapsed(0)
      setAlert30Sent(false)
      setAlert60Sent(false)
      setAlertMessage('Sessão cancelada.')
    },
  })

  useEffect(() => {
    if (!selectedTaskId || activeSession || taskAutoStarted) return

    const taskExists = (allTasksData?.items || []).some((task) => task.id === selectedTaskId)
    if (!taskExists) return

    setTaskAutoStarted(true)
    startMutation.mutate(selectedTaskId)
  }, [selectedTaskId, activeSession, taskAutoStarted, allTasksData?.items, startMutation])

  useEffect(() => {
    if (!activeSession) {
      setElapsed(0)
      return undefined
    }

    setElapsed(calculateElapsed(activeSession))

    const interval = setInterval(() => {
      setElapsed(calculateElapsed(activeSession))
    }, 1000)

    return () => clearInterval(interval)
  }, [activeSession])

  const playAlertSound = useCallback(() => {
    const audio = alertAudioRef.current
    if (!audio) return

    audio.currentTime = 0
    audio.play().catch(() => {})
  }, [])

  useEffect(() => {
    if (elapsed >= 1800 && !alert30Sent && preferences.focusAlert30Enabled) {
      setAlert30Sent(true)
      setAlertMessage('30 minutos de foco. Faça uma micro pausa de 2 minutos.')
      playAlertSound()
    }

    if (elapsed >= 3600 && !alert60Sent && preferences.focusAlert60Enabled) {
      setAlert60Sent(true)
      setAlertMessage('60 minutos de foco. Levante e se mova por alguns minutos.')
      playAlertSound()
    }
  }, [elapsed, alert30Sent, alert60Sent, preferences.focusAlert30Enabled, preferences.focusAlert60Enabled, playAlertSound])

  useEffect(() => {
    if (!alertMessage) return undefined

    const timeout = window.setTimeout(() => {
      setAlertMessage('')
    }, 5000)

    return () => window.clearTimeout(timeout)
  }, [alertMessage])

  useEffect(() => {
    const audio = new Audio('data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAAAA/////wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAP///wAAAA==')
    audio.volume = 0.35
    alertAudioRef.current = audio
  }, [])

  const handleSpaceShortcut = useCallback((event) => {
    if (event.key !== ' ' || !activeSession) return
    event.preventDefault()

    if (activeSession.status === 'running') {
      pauseMutation.mutate(activeSession.id)
    }

    if (activeSession.status === 'paused') {
      resumeMutation.mutate(activeSession.id)
    }
  }, [activeSession, pauseMutation, resumeMutation])

  useEffect(() => {
    window.addEventListener('keydown', handleSpaceShortcut)
    return () => window.removeEventListener('keydown', handleSpaceShortcut)
  }, [handleSpaceShortcut])

  const isRunning = activeSession?.status === 'running'
  const isPaused = activeSession?.status === 'paused'
  const selectableTasks = useMemo(() => getSelectableTasks(tasksData, allTasksData), [tasksData, allTasksData])
  const focusSuggestion = useMemo(
    () => getFocusSuggestion({ activeSession, aiPriorities, elapsed }),
    [activeSession, elapsed, aiPriorities],
  )

  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando sessão de foco...</p>
      </Card>
    )
  }

  if (!activeSession) {
    return (
      <FocusEmptyState
        cleanMode={cleanMode}
        hideSidebar={hideSidebar}
        onSetCleanMode={setCleanMode}
        onSetFocusVisibility={setFocusVisibility}
        selectableTasks={selectableTasks}
        setShowTaskSelect={setShowTaskSelect}
        showTaskSelect={showTaskSelect}
        startMutation={startMutation}
      />
    )
  }

  return (
    <ActiveFocusSession
      activeSession={activeSession}
      activeTask={activeTask}
      alertMessage={alertMessage}
      cancelMutation={cancelMutation}
      cleanMode={cleanMode}
      elapsed={elapsed}
      finishMutation={finishMutation}
      focusSuggestion={focusSuggestion}
      hideReader={hideReader}
      hideSidebar={hideSidebar}
      isPaused={isPaused}
      isRunning={isRunning}
      onSetCleanMode={setCleanMode}
      onSetFocusVisibility={setFocusVisibility}
      pauseMutation={pauseMutation}
      resumeMutation={resumeMutation}
    />
  )
}