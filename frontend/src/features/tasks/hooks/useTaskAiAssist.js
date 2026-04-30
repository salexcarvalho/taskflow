import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import * as aiApi from '../../../api/ai'
import { formatChecklistForTextarea, normalizeChecklistItem, sumChecklistMinutes } from '../utils/checklist'

export default function useTaskAiAssist({ activeWorkspaceId, setValue, watch }) {
  const [aiFeedback, setAiFeedback] = useState('')
  const [aiNextActions, setAiNextActions] = useState([])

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

  const resetAiAssist = () => {
    setAiFeedback('')
    setAiNextActions([])
  }

  const generateBreakdown = () => {
    const title = String(watch('title') || '').trim()
    const objective = String(watch('description') || '').trim()
    if (!title || !objective || !activeWorkspaceId) {
      setAiFeedback('Informe título e descrição antes de usar a quebra automática por IA.')
      return
    }
    setAiFeedback('')
    breakdownMutation.mutate({ title, objective })
  }

  const generateNextAction = (taskId) => {
    if (!taskId || !activeWorkspaceId) {
      setAiFeedback('Salve a tarefa primeiro para gerar próxima ação por IA.')
      return
    }
    setAiFeedback('')
    nextActionMutation.mutate(taskId)
  }

  return {
    aiFeedback,
    aiNextActions,
    breakdownMutation,
    generateBreakdown,
    generateNextAction,
    nextActionMutation,
    resetAiAssist,
    setAiFeedback,
  }
}