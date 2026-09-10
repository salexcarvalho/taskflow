import { Button, Card } from '../../../components/ui'

export default function FocusEmptyState({ cleanMode, hideSidebar, onSetCleanMode, onSetFocusVisibility, selectableTasks, setShowTaskSelect, showTaskSelect, startMutation }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card soft className="page-hero">
        <div className="py-16 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--brand)]">Execução</p>
          <h1 className="mb-3 text-4xl font-heading font-bold text-[color:var(--text-primary)] sm:text-5xl">Modo Foco</h1>
          <p className="mx-auto mb-8 max-w-xl text-[color:var(--text-secondary)]">
            Tela dedicada para execução. Escolha uma tarefa e mantenha uma única prioridade por vez.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => setShowTaskSelect(true)} size="lg">
              Iniciar sessão
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => onSetCleanMode(!cleanMode)}>
              {cleanMode ? 'Sair do modo clean' : 'Modo clean'}
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => onSetFocusVisibility('hideSidebar', !hideSidebar)}>
              {hideSidebar ? 'Mostrar sidebar' : 'Ocultar sidebar'}
            </Button>
          </div>
        </div>
      </Card>

      {showTaskSelect ? (
        <Card aria-label="Selecionar tarefa de foco">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-heading font-semibold text-[color:var(--text-primary)]">Selecione uma tarefa</h2>
            <Button variant="ghost" size="sm" onClick={() => setShowTaskSelect(false)}>
              Fechar
            </Button>
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {selectableTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => startMutation.mutate(task.id)}
                disabled={startMutation.isPending}
                className="w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-3 text-left transition hover:border-[color:var(--brand)] hover:bg-[color:var(--bg-soft)]"
              >
                <p className="font-semibold text-[color:var(--text-primary)]">{task.title}</p>
                <p className="text-sm text-[color:var(--text-muted)]">{task.priority} - {task.status}</p>
              </button>
            ))}
            {selectableTasks.length === 0 ? (
              <p className="text-sm text-[color:var(--text-muted)]">Sem tarefas disponíveis. Crie ou mova tarefas para iniciar foco.</p>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  )
}