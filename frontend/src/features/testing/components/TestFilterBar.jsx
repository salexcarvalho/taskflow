import { Card } from '../../../components/ui'
import { COVERAGE_OPTIONS, PRIORITY_OPTIONS, RESULT_LABELS, RESULT_ORDER } from '../testingConstants'

function Select({ label, value, onChange, children }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
      {label}
      <select
        className="input h-9 min-w-[9rem] text-sm font-normal normal-case tracking-normal text-slate-800"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </label>
  )
}

export default function TestFilterBar({ filters, apps, categories, onChange, onReset }) {
  return (
    <Card className="flex flex-wrap items-end gap-3 p-4">
      <label className="flex flex-1 flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Buscar módulo
        <input
          type="search"
          className="input h-9 text-sm font-normal normal-case tracking-normal text-slate-800"
          placeholder="Nome do módulo…"
          value={filters.search}
          onChange={(event) => onChange('search', event.target.value)}
        />
      </label>

      <Select label="App" value={filters.app} onChange={(value) => onChange('app', value)}>
        <option value="">Todos</option>
        {apps.map((app) => (
          <option key={app} value={app}>{app}</option>
        ))}
      </Select>

      <Select label="Prioridade" value={filters.priority} onChange={(value) => onChange('priority', value)}>
        <option value="">Todas</option>
        {PRIORITY_OPTIONS.map((priority) => (
          <option key={priority} value={priority}>{priority}</option>
        ))}
      </Select>

      <Select label="Cobertura e2e" value={filters.coverage} onChange={(value) => onChange('coverage', value)}>
        <option value="">Todas</option>
        {COVERAGE_OPTIONS.map((coverage) => (
          <option key={coverage} value={coverage}>{coverage}</option>
        ))}
      </Select>

      <Select label="Resultado" value={filters.result} onChange={(value) => onChange('result', value)}>
        <option value="">Todos</option>
        {RESULT_ORDER.map((result) => (
          <option key={result} value={result}>{RESULT_LABELS[result]}</option>
        ))}
      </Select>

      <Select label="Categoria" value={filters.category} onChange={(value) => onChange('category', value)}>
        <option value="">Todas</option>
        {categories.map((category) => (
          <option key={category} value={category}>{category}</option>
        ))}
      </Select>

      <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
        Limpar
      </button>
    </Card>
  )
}
