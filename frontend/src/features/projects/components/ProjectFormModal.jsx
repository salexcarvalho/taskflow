import AiFieldAssistButton from '../../../components/ai/AiFieldAssistButton'
import { Button } from '../../../components/ui'

export default function ProjectFormModal({
  activeWorkspaceId,
  aiFeedback,
  clientOptions,
  createMutation,
  editingProject,
  errors,
  getValues,
  handleSubmit,
  hasLegacyClient,
  onClose,
  onSubmit,
  register,
  selectedClientName,
  setAiFeedback,
  setValue,
  updateMutation,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 px-4 py-6 backdrop-blur-md sm:py-8" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="dialog-panel max-h-[calc(100vh-3rem)] w-full max-w-2xl overflow-y-auto sm:max-h-[calc(100vh-4rem)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
          <h2 id="project-modal-title" className="text-2xl font-heading font-semibold text-slate-900">
            {editingProject ? 'Editar projeto' : 'Novo projeto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de novo projeto"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--border)] text-lg text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
          {createMutation.error || updateMutation.error ? (
            <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              Não foi possível salvar o projeto. Tente novamente.
            </div>
          ) : null}

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <label htmlFor="project-title" className="block text-sm font-semibold text-slate-700">
                Título
              </label>
              <AiFieldAssistButton
                workspaceId={activeWorkspaceId}
                resourceType="project"
                targetField="title"
                getValues={getValues}
                setValue={setValue}
                onFeedback={setAiFeedback}
              />
            </div>
            <input
              id="project-title"
              className="input"
              placeholder="Ex.: Projeto Q3"
              {...register('title', { required: 'Título é obrigatório.' })}
            />
            {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <label htmlFor="project-description" className="block text-sm font-semibold text-slate-700">
                Descrição
              </label>
              <AiFieldAssistButton
                workspaceId={activeWorkspaceId}
                resourceType="project"
                targetField="description"
                getValues={getValues}
                setValue={setValue}
                onFeedback={setAiFeedback}
              />
            </div>
            <textarea
              id="project-description"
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
              <label htmlFor="project-status" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Status
              </label>
              <select id="project-status" className="input" {...register('status')}>
                <option value="draft">Rascunho</option>
                <option value="planned">Planejado</option>
                <option value="active">Ativo</option>
                <option value="on_hold">Em espera</option>
                <option value="completed">Concluído</option>
                <option value="archived">Arquivado</option>
              </select>
            </div>

            <div>
              <label htmlFor="project-priority" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Prioridade
              </label>
              <select id="project-priority" className="input" {...register('priority')}>
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>

            <div>
              <label htmlFor="project-start-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Início
              </label>
              <input id="project-start-date" type="date" className="input" {...register('start_date')} />
            </div>

            <div>
              <label htmlFor="project-end-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Fim
              </label>
              <input id="project-end-date" type="date" className="input" {...register('end_date')} />
            </div>

            <div>
              <label htmlFor="project-client" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Cliente
              </label>
              <select id="project-client" className="input" {...register('client_name')}>
                <option value="">Sem cliente</option>
                {hasLegacyClient ? <option value={selectedClientName}>{selectedClientName}</option> : null}
                {clientOptions.map((client) => (
                  <option key={client.id} value={client.name}>{client.name}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Use um cliente cadastrado na área de Clientes para manter o projeto vinculado ao cadastro oficial.
              </p>
            </div>

            <div>
              <label htmlFor="project-budget" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Budget (R$)
              </label>
              <input id="project-budget" type="number" min="0" step="0.01" className="input" {...register('budget')} />
            </div>

            <div>
              <label htmlFor="project-color" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Cor
              </label>
              <input id="project-color" type="color" className="h-11 w-full rounded-lg border border-slate-300 bg-white" {...register('color')} />
            </div>

            <div>
              <label htmlFor="project-icon" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Ícone (emoji)
              </label>
              <input id="project-icon" className="input" placeholder="🚀" {...register('icon')} />
            </div>
          </div>

          <div>
            <label htmlFor="project-tags" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Tags (separadas por vírgula)
            </label>
            <input id="project-tags" className="input" placeholder="saas, q2, estratégico" {...register('tags')} />
          </div>

          <div className="mt-2 flex flex-col-reverse gap-2 border-t border-[color:var(--border)] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" onClick={onClose} variant="secondary">
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {createMutation.isPending || updateMutation.isPending
                ? 'Salvando...'
                : (editingProject ? 'Salvar alterações' : 'Criar projeto')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}