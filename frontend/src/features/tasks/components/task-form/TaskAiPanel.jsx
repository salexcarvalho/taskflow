import { Button, Card } from '../../../../components/ui'

export default function TaskAiPanel({
  activeWorkspaceId,
  aiFeedback,
  aiNextActions,
  breakdownMutation,
  editingTask,
  nextActionMutation,
  onGenerateBreakdown,
  onGenerateNextAction,
}) {
  const isErrorFeedback = aiFeedback.includes('não foi') || aiFeedback.includes('Informe') || aiFeedback.includes('Salve')

  return (
    <Card className="border border-dashed border-teal-200 bg-teal-50/60">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm font-semibold text-teal-900">Assistente de IA</p>
          <p className="mt-1 text-xs text-teal-800">
            Quebre tarefa em checklist acionável e, ao editar uma tarefa existente, gere a próxima ação recomendada.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={onGenerateBreakdown} disabled={breakdownMutation.isPending || !activeWorkspaceId}>
            {breakdownMutation.isPending ? 'Quebrando...' : 'Quebrar com IA'}
          </Button>
          {editingTask ? (
            <Button type="button" onClick={onGenerateNextAction} disabled={nextActionMutation.isPending || !activeWorkspaceId}>
              {nextActionMutation.isPending ? 'Gerando...' : 'Próxima ação IA'}
            </Button>
          ) : null}
        </div>
      </div>

      {aiFeedback ? (
        <p className={`mt-3 text-sm ${isErrorFeedback ? 'text-rose-700' : 'text-teal-800'}`}>
          {aiFeedback}
        </p>
      ) : null}

      {aiNextActions.length > 0 ? (
        <div className="mt-3 space-y-2">
          {aiNextActions.map((action, index) => (
            <div key={`${action.description}-${index}`} className="rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">{action.description}</p>
              <p className="mt-1 text-xs text-slate-500">
                {action.priority ? `Prioridade ${action.priority}` : 'Prioridade não informada'}
                {action.estimated_minutes ? ` • ${action.estimated_minutes} min` : ''}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  )
}