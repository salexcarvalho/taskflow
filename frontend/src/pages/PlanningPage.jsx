import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import AiFieldAssistButton from '../components/ai/AiFieldAssistButton'
import * as plansApi from '../api/plans'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { Button, Card, Badge } from '../components/ui'

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const statusTone = {
  draft: 'bg-slate-100 text-slate-600',
  active: 'bg-sky-100 text-sky-700',
  completed: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-slate-200 text-slate-500',
}

const statusLabel = {
  draft: 'Rascunho',
  active: 'Ativo',
  completed: 'Concluído',
  archived: 'Arquivado',
}

export default function PlanningPage() {
  const [showModal, setShowModal] = useState(false)
  const [aiFeedback, setAiFeedback] = useState('')
  const queryClient = useQueryClient()
  const { activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      start_date: '',
      end_date: '',
    },
  })

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: plansApi.getPlans,
  })

  const createMutation = useMutation({
    mutationFn: plansApi.createPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
      setShowModal(false)
      reset()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: plansApi.deletePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] })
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

  const onSubmit = (data) => {
    createMutation.mutate({
      ...data,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
    })
  }

  const onDeletePlan = (planId, planTitle) => {
    const confirmed = window.confirm(`Excluir o plano "${planTitle}"?`) // eslint-disable-line no-alert
    if (confirmed) {
      deleteMutation.mutate(planId)
    }
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Roadmap tático</p>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Planejamento</h1>
          <p className="text-slate-600">
            <span className="tabular-nums font-semibold">{plans.length}</span> planos estratégicos registrados.
          </p>
        </div>

        <Button type="button" onClick={() => setShowModal(true)}>
          + Novo plano
        </Button>
      </Card>

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando planos...</p>
        </Card>
      ) : plans.length === 0 ? (
        <Card className="text-center">
          <p className="text-slate-600">Nenhum plano criado.</p>
          <p className="mt-1 text-sm text-slate-500">Comece adicionando objetivos e janela de execução.</p>
        </Card>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Planos cadastrados">
          {plans.map((plan) => {
            const progress = Math.min(100, Math.max(0, Math.round(plan.progress || 0)))
            return (
              <Card key={plan.id} className="interactive-lift flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-heading font-semibold text-slate-900">{plan.title}</h2>
                    {plan.description ? (
                      <p className="mt-1 line-clamp-3 text-sm text-slate-600">{plan.description}</p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">Sem descrição.</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      toggleFavorite({
                        id: plan.id,
                        type: 'plan',
                        label: plan.title,
                        path: '/planning',
                      })
                    }
                    className="text-slate-300 hover:text-amber-500"
                    aria-label="Favoritar plano"
                  >
                    {isFavorite('plan', plan.id) ? '★' : '☆'}
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <Badge className={statusTone[plan.status] || statusTone.draft}>{statusLabel[plan.status] || plan.status}</Badge>
                  <span className="tabular-nums text-sm font-semibold text-slate-700">{progress}%</span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-teal-700" style={{ width: `${progress}%` }} aria-hidden="true" />
                </div>

                {plan.start_date && plan.end_date ? (
                  <p className="mt-3 text-sm text-slate-600">
                    {dateFormatter.format(new Date(plan.start_date))} - {dateFormatter.format(new Date(plan.end_date))}
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-slate-400">Período não definido.</p>
                )}

                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    onClick={() => onDeletePlan(plan.id, plan.title)}
                    disabled={deleteMutation.isPending}
                    variant="ghost"
                    className="border border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    Excluir
                  </Button>
                </div>
              </Card>
            )
          })}
        </section>
      )}

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md" onClick={() => setShowModal(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-modal-title"
            className="dialog-panel max-h-[92vh] w-full max-w-2xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
              <h2 id="plan-modal-title" className="text-2xl font-heading font-semibold text-slate-900">
                Novo plano
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Fechar modal de novo plano"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--border)] text-lg text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
              {createMutation.error ? (
                <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Não foi possível criar o plano. Tente novamente.
                </div>
              ) : null}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor="plan-title" className="block text-sm font-semibold text-slate-700">
                    Título
                  </label>
                  <AiFieldAssistButton
                    workspaceId={activeWorkspaceId}
                    resourceType="plan"
                    targetField="title"
                    getValues={getValues}
                    setValue={setValue}
                    onFeedback={setAiFeedback}
                  />
                </div>
                <input
                  id="plan-title"
                  className="input"
                  placeholder="Ex.: Lançamento Q3"
                  {...register('title', { required: 'Título é obrigatório.' })}
                />
                {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor="plan-description" className="block text-sm font-semibold text-slate-700">
                    Descrição
                  </label>
                  <AiFieldAssistButton
                    workspaceId={activeWorkspaceId}
                    resourceType="plan"
                    targetField="description"
                    getValues={getValues}
                    setValue={setValue}
                    onFeedback={setAiFeedback}
                  />
                </div>
                <textarea
                  id="plan-description"
                  rows={3}
                  className="input"
                  placeholder="Escopo e metas principais"
                  {...register('description')}
                />
              </div>

              {aiFeedback ? (
                <div className={`rounded-lg border px-3 py-2 text-sm ${aiFeedback.includes('Não foi') || aiFeedback.includes('Selecione') || aiFeedback.includes('Preencha') ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-teal-200 bg-teal-50 text-teal-800'}`}>
                  {aiFeedback}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-start-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Início
                  </label>
                  <input id="plan-start-date" type="date" className="input" {...register('start_date')} />
                </div>

                <div>
                  <label htmlFor="plan-end-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Fim
                  </label>
                  <input id="plan-end-date" type="date" className="input" {...register('end_date')} />
                </div>
              </div>

              <div className="mt-2 flex flex-col-reverse gap-2 border-t border-[color:var(--border)] pt-4 sm:flex-row sm:justify-end">
                <Button type="button" onClick={() => setShowModal(false)} variant="secondary">
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Criando...' : 'Criar plano'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
