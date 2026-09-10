import { Badge, Card } from '../../../components/ui'
import { RESULT_LABELS, RESULT_ORDER, RESULT_TONES, formatPercent, sumCounts } from '../testingConstants'

function BreakdownTable({ title, rows, emptyLabel }) {
  const entries = Object.entries(rows || {}).sort(([a], [b]) => a.localeCompare(b))

  return (
    <Card className="p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">Grupo</th>
              {RESULT_ORDER.map((result) => (
                <th key={result} className="py-2 px-2 text-right font-semibold">{RESULT_LABELS[result]}</th>
              ))}
              <th className="py-2 pl-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td className="py-3 text-slate-500" colSpan={RESULT_ORDER.length + 2}>{emptyLabel}</td>
              </tr>
            ) : (
              entries.map(([group, counts]) => (
                <tr key={group} className="border-t border-[color:var(--border)]">
                  <td className="py-2 pr-3 font-medium text-slate-800">{group}</td>
                  {RESULT_ORDER.map((result) => (
                    <td key={result} className="py-2 px-2 text-right tabular-nums text-slate-600">{counts[result] || 0}</td>
                  ))}
                  <td className="py-2 pl-2 text-right font-semibold tabular-nums text-slate-900">{sumCounts(counts)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

export default function TestCoverageSummary({ progress }) {
  if (!progress) return null

  const stats = [
    { label: 'Cenários', value: progress.total_scenarios },
    { label: 'Executados', value: progress.executed },
    { label: 'Taxa de execução', value: formatPercent(progress.execution_rate) },
    { label: 'Taxa de aprovação', value: formatPercent(progress.pass_rate) },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-1 text-3xl font-heading font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {RESULT_ORDER.map((result) => (
          <Badge key={result} tone={RESULT_TONES[result]}>
            {RESULT_LABELS[result]}: {progress.by_result?.[result] || 0}
          </Badge>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <BreakdownTable title="Por prioridade" rows={progress.by_priority} emptyLabel="Nenhum cenário importado." />
        <BreakdownTable title="Por app" rows={progress.by_app} emptyLabel="Nenhum cenário importado." />
      </div>
    </div>
  )
}
