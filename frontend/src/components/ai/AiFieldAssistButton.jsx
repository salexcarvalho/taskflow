import { useMutation } from '@tanstack/react-query'
import * as aiApi from '../../api/ai'

const FIELD_LABELS = {
  title: 'título',
  description: 'descrição',
}

function SparklesIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
      <path d="M12 3l1.2 3.3L16.5 7.5l-3.3 1.2L12 12l-1.2-3.3L7.5 7.5l3.3-1.2L12 3Z" />
      <path d="M19 13l.8 2.2L22 16l-2.2.8L19 19l-.8-2.2L16 16l2.2-.8L19 13Z" />
      <path d="M6 14l.9 2.1L9 17l-2.1.9L6 20l-.9-2.1L3 17l2.1-.9L6 14Z" />
    </svg>
  )
}

export default function AiFieldAssistButton({
  workspaceId,
  resourceType,
  targetField,
  getValues,
  setValue,
  onFeedback,
}) {
  const mutation = useMutation({
    mutationFn: (payload) => aiApi.refineText(payload),
    onSuccess: (payload) => {
      setValue(targetField, payload.value, { shouldDirty: true, shouldTouch: true })
      onFeedback?.(`IA atualizou ${FIELD_LABELS[targetField]} com base no contexto atual.`)
    },
    onError: (error) => {
      onFeedback?.(error?.response?.data?.detail || error?.message || `Não foi possível refinar ${FIELD_LABELS[targetField]} com IA.`)
    },
  })

  const handleClick = () => {
    const title = String(getValues('title') || '').trim()
    const description = String(getValues('description') || '').trim()

    if (!workspaceId) {
      onFeedback?.('Selecione um workspace antes de usar a IA.')
      return
    }

    if (!title && !description) {
      onFeedback?.('Preencha título ou descrição antes de pedir refinamento por IA.')
      return
    }

    onFeedback?.('')
    mutation.mutate({
      workspaceId,
      resourceType,
      targetField,
      title,
      description,
    })
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={mutation.isPending || !workspaceId}
      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-teal-200 bg-teal-50 text-teal-700 transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-60"
      aria-label={`Refinar ${FIELD_LABELS[targetField]} com IA`}
      title={`Refinar ${FIELD_LABELS[targetField]} com IA`}
    >
      <SparklesIcon />
    </button>
  )
}
