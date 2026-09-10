import { Badge, Card } from '../../../components/ui'
import { RESULT_TONES } from '../testingConstants'
import TestResultSelect from './TestResultSelect'

export default function TestScenarioTable({
  scenarios,
  isLoading,
  canEditResult,
  pendingTaskId,
  onOpen,
  onResultChange,
}) {
  return (
    <Card className="p-0">
      <div className="flex items-center justify-between border-b border-[color:var(--border)] px-5 py-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Cenários</h2>
        <span className="text-xs text-slate-500">{scenarios.length}</span>
      </div>

      {isLoading ? (
        <p className="px-5 py-6 text-sm text-slate-500">Carregando cenários…</p>
      ) : scenarios.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">Nenhum cenário para os filtros atuais.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2 font-semibold">ID</th>
                <th className="px-3 py-2 font-semibold">Cenário</th>
                <th className="px-3 py-2 font-semibold">Categoria</th>
                <th className="px-3 py-2 font-semibold">Coluna</th>
                <th className="px-3 py-2 font-semibold">Resultado</th>
                <th className="px-5 py-2 font-semibold">Ação</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((scenario) => (
                <tr key={scenario.id} className="border-t border-[color:var(--border)] align-middle">
                  <td className="px-5 py-2.5 font-mono text-xs text-cyan-700">{scenario.test.scenario_key}</td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      className="text-left font-medium text-slate-900 hover:text-cyan-700 hover:underline"
                      onClick={() => onOpen(scenario)}
                    >
                      {scenario.title}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{scenario.test.category || '—'}</td>
                  <td className="px-3 py-2.5 text-slate-600">{scenario.column_name || '—'}</td>
                  <td className="px-3 py-2.5">
                    {canEditResult ? (
                      <TestResultSelect
                        value={scenario.test.result}
                        disabled={pendingTaskId === scenario.id}
                        onChange={(result) => onResultChange(scenario.id, result)}
                        className="input h-8 w-40 text-xs"
                      />
                    ) : (
                      <Badge tone={RESULT_TONES[scenario.test.result]}>{scenario.test.result_label}</Badge>
                    )}
                  </td>
                  <td className="px-5 py-2.5">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onOpen(scenario)}
                    >
                      Detalhe
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
