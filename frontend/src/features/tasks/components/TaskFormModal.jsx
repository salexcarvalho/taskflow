import AiFieldAssistButton from '../../../components/ai/AiFieldAssistButton'
import { Button } from '../../../components/ui'
import { taskStatusOptions } from '../../../constants/taskMeta'
import { getMemberDisplayName } from '../utils/checklist'
import TaskAiPanel from './task-form/TaskAiPanel'
import TaskWatchersField from './task-form/TaskWatchersField'

export default function TaskFormModal({
  activeMembers,
  activeWorkspaceId,
  aiFeedback,
  aiNextActions,
  boards,
  breakdownMutation,
  createMutation,
  editingTask,
  errors,
  getValues,
  nextActionMutation,
  onAiFeedback,
  onAddWatcher,
  onAddWatcherByQuery,
  onClose,
  onGenerateBreakdown,
  onGenerateNextAction,
  onRemoveWatcher,
  onSubmit,
  onWatcherQueryChange,
  projects,
  register,
  selectedWatcherIds,
  setValue,
  tasks,
  updateMutation,
  watcherMemberById,
  watcherQuery,
  watcherSuggestions,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 px-4 py-6 backdrop-blur-md sm:py-8" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="dialog-panel max-h-[calc(100vh-3rem)] w-full max-w-5xl overflow-y-auto sm:max-h-[calc(100vh-4rem)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
          <h2 id="task-modal-title" className="text-2xl font-heading font-semibold text-slate-900">
            {editingTask ? 'Editar tarefa' : 'Nova tarefa'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de nova tarefa"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--border)] text-lg text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
          >
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
          {createMutation.error || updateMutation.error ? (
            <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              Não foi possível salvar a tarefa. Revise os campos e tente novamente.
            </div>
          ) : null}

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <label htmlFor="task-title" className="block text-sm font-semibold text-slate-700">
                Título
              </label>
              <AiFieldAssistButton
                workspaceId={activeWorkspaceId}
                resourceType="task"
                targetField="title"
                getValues={getValues}
                setValue={setValue}
                onFeedback={onAiFeedback}
              />
            </div>
            <input
              id="task-title"
              className="input"
              placeholder="Ex.: Revisar backlog da sprint..."
              {...register('title', { required: 'Título é obrigatório.' })}
            />
            {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <label htmlFor="task-description" className="block text-sm font-semibold text-slate-700">
                Descrição
              </label>
              <AiFieldAssistButton
                workspaceId={activeWorkspaceId}
                resourceType="task"
                targetField="description"
                getValues={getValues}
                setValue={setValue}
                onFeedback={onAiFeedback}
              />
            </div>
            <textarea
              id="task-description"
              rows={3}
              className="input"
              placeholder="Contexto da tarefa..."
              {...register('description')}
            />
          </div>

          <TaskAiPanel
            activeWorkspaceId={activeWorkspaceId}
            aiFeedback={aiFeedback}
            aiNextActions={aiNextActions}
            breakdownMutation={breakdownMutation}
            editingTask={editingTask}
            nextActionMutation={nextActionMutation}
            onGenerateBreakdown={onGenerateBreakdown}
            onGenerateNextAction={onGenerateNextAction}
          />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div>
              <label htmlFor="task-board" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Produto / Board
              </label>
              <select
                id="task-board"
                className="input"
                disabled={Boolean(editingTask)}
                {...register('board_id', {
                  required: editingTask ? false : 'Selecione um board.',
                })}
              >
                <option value="">Selecione um board</option>
                {boards.map((board) => (
                  <option key={board.id} value={board.id}>
                    {board.name}
                  </option>
                ))}
              </select>
              {errors.board_id ? <p className="mt-1 text-sm text-rose-600">{errors.board_id.message}</p> : null}
              {editingTask ? <p className="mt-1 text-xs text-slate-500">Board não pode ser alterado nesta versão.</p> : null}
            </div>

            <div>
              <label htmlFor="task-project" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Projeto
              </label>
              <select
                id="task-project"
                className="input"
                {...register('project_id', { required: 'Selecione um projeto.' })}
              >
                <option value="">Selecione um projeto</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
              {errors.project_id ? <p className="mt-1 text-sm text-rose-600">{errors.project_id.message}</p> : null}
            </div>

            <div>
              <label htmlFor="task-parent" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Tarefa pai
              </label>
              <select id="task-parent" className="input" {...register('parent_task_id')}>
                <option value="">Sem tarefa pai</option>
                {tasks
                  .filter((task) => !editingTask || task.id !== editingTask.id)
                  .slice(0, 120)
                  .map((task) => (
                    <option key={task.id} value={task.id}>{task.title}</option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label htmlFor="task-priority" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Prioridade
              </label>
              <select id="task-priority" className="input" {...register('priority')}>
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
                <option value="critical">Crítica</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Status
              </label>
              <select id="task-status" className="input" {...register('status')}>
                {taskStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-start-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Início
              </label>
              <input id="task-start-date" type="date" className="input" {...register('start_date')} />
            </div>

            <div>
              <label htmlFor="task-due-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Prazo
              </label>
              <input id="task-due-date" type="date" className="input" {...register('due_date')} />
            </div>

            <div>
              <label htmlFor="task-estimated" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Tempo estimado (min)
              </label>
              <input id="task-estimated" type="number" min="0" className="input" {...register('estimated_time_minutes')} />
            </div>

            <div>
              <label htmlFor="task-actual" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Tempo real (min)
              </label>
              <input id="task-actual" type="number" min="0" className="input" {...register('actual_time_minutes')} />
            </div>
          </div>

          <div>
            <label htmlFor="task-assignee" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Responsável
            </label>
            <select id="task-assignee" className="input" {...register('assignee_id')}>
              <option value="">Não atribuído</option>
              {activeMembers.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {getMemberDisplayName(member)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div>
              <label htmlFor="task-tags" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Tags (separadas por vírgula)
              </label>
              <input id="task-tags" className="input" placeholder="frontend, sprint, urgente" {...register('tags')} />
            </div>

            <TaskWatchersField
              onAddWatcher={onAddWatcher}
              onAddWatcherByQuery={onAddWatcherByQuery}
              onRemoveWatcher={onRemoveWatcher}
              onWatcherQueryChange={onWatcherQueryChange}
              selectedWatcherIds={selectedWatcherIds}
              watcherMemberById={watcherMemberById}
              watcherQuery={watcherQuery}
              watcherSuggestions={watcherSuggestions}
            />
          </div>

          <div>
            <label htmlFor="task-checklist" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Checklist (um item por linha)
            </label>
            <textarea id="task-checklist" rows={4} className="input" placeholder={'Definir escopo\nImplementar\nValidar'} {...register('checklist')} />
          </div>

          <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
            <span className="text-sm font-semibold text-slate-700">Tarefa bloqueada</span>
            <input type="checkbox" {...register('is_blocked')} />
          </label>

          <div className="mt-2 flex flex-col-reverse gap-2 border-t border-[color:var(--border)] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" onClick={onClose} variant="secondary">
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {createMutation.isPending || updateMutation.isPending
                ? 'Salvando...'
                : (editingTask ? 'Salvar alterações' : 'Criar tarefa')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}