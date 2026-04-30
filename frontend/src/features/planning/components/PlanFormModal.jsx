import AiFieldAssistButton from '../../../components/ai/AiFieldAssistButton'
import { Button } from '../../../components/ui'

export default function PlanFormModal({
  activeWorkspaceId,
  aiFeedback,
  createMutation,
  errors,
  getValues,
  onClose,
  onFeedback,
  onSubmit,
  register,
  setValue,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 px-4 py-6 backdrop-blur-md sm:py-8" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-modal-title"
        className="dialog-panel max-h-[calc(100vh-3rem)] w-full max-w-2xl overflow-y-auto sm:max-h-[calc(100vh-4rem)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
          <h2 id="plan-modal-title" className="text-2xl font-heading font-semibold text-slate-900">
            Novo plano
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de novo plano"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--border)] text-lg text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
          >
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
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
                onFeedback={onFeedback}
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
                onFeedback={onFeedback}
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
            <Button type="button" onClick={onClose} variant="secondary">
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Criando...' : 'Criar plano'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}