import { Link } from 'react-router-dom'
import { Badge, Button, Card, TimerDisplay } from '../../../components/ui'

export default function ActiveFocusSession({
  activeSession,
  activeTask,
  alertMessage,
  cancelMutation,
  cleanMode,
  elapsed,
  finishMutation,
  focusSuggestion,
  hideReader,
  hideSidebar,
  isPaused,
  isRunning,
  onSetCleanMode,
  onSetFocusVisibility,
  pauseMutation,
  resumeMutation,
}) {
  return (
    <div className={`mx-auto space-y-6 ${(cleanMode || hideSidebar || hideReader) ? 'max-w-none' : 'max-w-4xl'}`}>
      <div className="flex items-center justify-between">
        <Link to="/dashboard" className="text-sm font-semibold text-[color:var(--text-muted)] hover:text-[color:var(--text-secondary)]">← Voltar ao dashboard</Link>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => onSetCleanMode(!cleanMode)}>
            {cleanMode ? 'Sair clean' : 'Modo clean'}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onSetFocusVisibility('hideSidebar', !hideSidebar)}>
            {hideSidebar ? 'Mostrar sidebar' : 'Ocultar sidebar'}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onSetFocusVisibility('hideReader', !hideReader)}>
            {hideReader ? 'Mostrar reader' : 'Ocultar reader'}
          </Button>
          <Badge tone={isRunning ? 'success' : isPaused ? 'warning' : 'default'}>
            {isRunning ? 'Executando' : isPaused ? 'Pausado' : activeSession.status}
          </Badge>
        </div>
      </div>

      <Card soft className="page-hero text-center">
        <p className="mb-3 text-sm uppercase tracking-wide text-[color:var(--text-muted)]">Tarefa atual</p>
        <h1 className="mx-auto mb-8 max-w-2xl text-balance text-3xl font-heading font-bold text-[color:var(--text-primary)] sm:text-5xl">
          {activeTask?.title || `Tarefa #${activeSession.task_id}`}
        </h1>

        <TimerDisplay seconds={elapsed} running={isRunning} />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {isRunning ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => pauseMutation.mutate(activeSession.id)}
              disabled={pauseMutation.isPending}
            >
              Pausar
            </Button>
          ) : null}

          {isPaused ? (
            <Button
              type="button"
              size="lg"
              onClick={() => resumeMutation.mutate(activeSession.id)}
              disabled={resumeMutation.isPending}
            >
              Continuar
            </Button>
          ) : null}

          <Button
            type="button"
            size="lg"
            onClick={() => finishMutation.mutate(activeSession.id)}
            disabled={finishMutation.isPending}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            Concluir
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => cancelMutation.mutate(activeSession.id)}
            disabled={cancelMutation.isPending}
            className="border border-rose-200 text-rose-700 hover:bg-rose-50"
          >
            Cancelar
          </Button>
        </div>

        <p className="mt-6 text-sm text-slate-500">
          Atalho: pressione <kbd className="rounded bg-[color:var(--bg-soft)] px-2 py-1">Espaço</kbd> para pausar ou continuar.
        </p>
      </Card>

      {focusSuggestion && !hideReader ? (
        <Card className="border-[color:var(--color-primary-light)] bg-[color:var(--bg-elevated)]">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-primary-dark)]">Sugestão de execução</p>
          <h2 className="mt-1 text-lg font-heading font-semibold text-[color:var(--text-primary)]">{focusSuggestion.title}</h2>
          <p className="mt-1 text-sm text-[color:var(--text-secondary)]">{focusSuggestion.message}</p>
        </Card>
      ) : null}

      {alertMessage ? (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {alertMessage}
        </div>
      ) : null}
    </div>
  )
}