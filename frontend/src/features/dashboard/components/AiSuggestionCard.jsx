import { Link } from 'react-router-dom'
import { Button, Card, PlayIcon } from '../../../components/ui'

export default function AiSuggestionCard({ aiStuckTasks, topAiSuggestion }) {
  return (
    <Card className="h-fit">
      <header className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-heading font-semibold text-slate-900">Sugestão da IA</h2>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">OpenRouter</span>
      </header>

      {topAiSuggestion ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Faça isso agora para destravar o dia:</p>
          <article className="rounded-xl border border-cyan-200 bg-[color:var(--bg-elevated)] p-3">
            <p className="font-semibold text-slate-900">{topAiSuggestion.title}</p>
            <p className="mt-1 text-sm text-slate-600">{topAiSuggestion.reason}</p>
            <p className="mt-2 text-xs text-cyan-700">Score {topAiSuggestion.priority_score?.toFixed?.(2) ?? topAiSuggestion.priority_score}</p>
          </article>
          <Button
            as={Link}
            to="/focus"
            variant="primary"
            size="sm"
            className="h-10 w-10 p-0"
            startIcon={PlayIcon}
            aria-label="Iniciar sessão de foco"
          />
        </div>
      ) : (
        <p className="text-sm text-slate-500">IA indisponível ou sem dados suficientes no workspace.</p>
      )}

      <div className="mt-5 border-t border-slate-200 pt-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tarefas travadas</p>
        {aiStuckTasks.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma tarefa travada detectada.</p>
        ) : (
          <ul className="space-y-2 text-sm text-slate-600">
            {aiStuckTasks.slice(0, 3).map((task) => (
              <li key={task.task_id} className="rounded-lg border border-amber-200 bg-[color:var(--bg-elevated)] px-3 py-2">
                <p className="font-semibold text-slate-900">{task.title}</p>
                <p>{task.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}