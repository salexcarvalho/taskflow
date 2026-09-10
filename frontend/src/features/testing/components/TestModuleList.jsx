import clsx from 'clsx'
import { Badge, Card } from '../../../components/ui'
import { COVERAGE_TONES, RESULT_LABELS, RESULT_ORDER, RESULT_TONES, sumCounts } from '../testingConstants'

function ResultDots({ counts }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {RESULT_ORDER.filter((result) => counts?.[result]).map((result) => (
        <Badge key={result} tone={RESULT_TONES[result]}>
          {counts[result]} {RESULT_LABELS[result].toLowerCase()}
        </Badge>
      ))}
    </div>
  )
}

export default function TestModuleList({ modules, isLoading, selectedKey, onSelect }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Módulos</h2>
        <span className="text-xs text-slate-500">{modules.length}</span>
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-slate-500">Carregando módulos…</p>
      ) : modules.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          Nenhum módulo importado ainda. Rode <code className="rounded bg-[color:var(--bg-soft)] px-1 py-0.5 font-mono text-xs">scripts/import_test_scenarios.py</code> para trazer os cenários de <code className="rounded bg-[color:var(--bg-soft)] px-1 py-0.5 font-mono text-xs">specs/tests</code>.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {modules.map((module) => {
            const isSelected = module.key === selectedKey
            return (
              <li key={module.id}>
                <button
                  type="button"
                  onClick={() => onSelect(isSelected ? null : module.key)}
                  aria-pressed={isSelected}
                  className={clsx(
                    'w-full rounded-xl border px-4 py-3 text-left transition',
                    isSelected
                      ? 'border-cyan-500 bg-cyan-50/60'
                      : 'border-[color:var(--border)] hover:bg-[color:var(--bg-soft)]'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-cyan-700">{module.key}</span>
                      <p className="font-semibold text-slate-900">{module.name}</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-500">
                      {sumCounts(module.scenario_counts)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    {module.app ? <span>{module.app}</span> : null}
                    {module.route ? <span className="font-mono">{module.route}</span> : null}
                    {module.priority ? <Badge tone="info">{module.priority}</Badge> : null}
                    {module.e2e_coverage ? (
                      <Badge tone={COVERAGE_TONES[module.e2e_coverage] || 'default'}>e2e: {module.e2e_coverage}</Badge>
                    ) : null}
                  </div>

                  <ResultDots counts={module.scenario_counts} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
