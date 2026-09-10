import { Badge, Modal } from '../../../components/ui'
import { COVERAGE_TONES, RESULT_TONES } from '../testingConstants'
import TestResultSelect from './TestResultSelect'

function MetaRow({ label, value, mono = false }) {
  if (!value) return null
  return (
    <div className="flex gap-2 text-sm">
      <dt className="w-32 shrink-0 text-slate-500">{label}</dt>
      <dd className={mono ? 'font-mono text-xs text-slate-800' : 'text-slate-800'}>{value}</dd>
    </div>
  )
}

export default function TestScenarioDetail({
  scenario,
  canEditResult,
  isSaving,
  onResultChange,
  onClose,
}) {
  if (!scenario) return null
  const { test } = scenario

  return (
    <Modal open title={scenario.title} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{test.scenario_key}</Badge>
          {test.category ? <Badge>{test.category}</Badge> : null}
          {test.priority ? <Badge tone="info">{test.priority}</Badge> : null}
          {test.e2e_coverage ? (
            <Badge tone={COVERAGE_TONES[test.e2e_coverage] || 'default'}>e2e: {test.e2e_coverage}</Badge>
          ) : null}
          <Badge tone={RESULT_TONES[test.result]}>{test.result_label}</Badge>
        </div>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resultado do teste</h3>
          <p className="mt-1 text-xs text-slate-500">
            Independente da coluna do Kanban. Um resultado terminal move a tarefa para “Concluído”.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {canEditResult ? (
              <TestResultSelect
                id={`result-${scenario.id}`}
                value={test.result}
                disabled={isSaving}
                onChange={(result) => onResultChange(scenario.id, result)}
                className="input h-9 w-56 text-sm"
              />
            ) : (
              <Badge tone={RESULT_TONES[test.result]}>{test.result_label}</Badge>
            )}
            <span className="text-xs text-slate-500">
              Coluna atual: <strong className="text-slate-700">{scenario.column_name || '—'}</strong>
            </span>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Gherkin</h3>
          <pre className="mt-2 overflow-x-auto rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-soft)] p-4 font-mono text-xs leading-relaxed text-slate-800">
            {test.gherkin || 'Cenário sem bloco Gherkin no arquivo de origem.'}
          </pre>
        </section>

        {test.test_data ? (
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Dados de teste</h3>
            <pre className="mt-2 overflow-x-auto rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-soft)] p-4 font-mono text-xs text-slate-800">
              {test.test_data}
            </pre>
          </section>
        ) : null}

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Módulo</h3>
          <dl className="mt-2 space-y-1.5">
            <MetaRow label="Chave" value={test.module_key} mono />
            <MetaRow label="Nome" value={test.module_name} />
            <MetaRow label="App" value={test.app} />
            <MetaRow label="Rota" value={test.route} mono />
            <MetaRow label="Perfis" value={test.profiles} />
            <MetaRow label="Spec" value={test.spec_ref} mono />
          </dl>
        </section>

        <div className="flex justify-end">
          <a className="btn btn-secondary btn-sm" href={`/board/${scenario.board_id}`}>
            Abrir no quadro
          </a>
        </div>
      </div>
    </Modal>
  )
}
