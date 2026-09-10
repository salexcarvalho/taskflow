import { RESULT_LABELS, RESULT_ORDER } from '../testingConstants'

/**
 * Seletor do eixo "Resultado", deliberadamente separado do status do Kanban:
 * a coluna diz o que está sendo feito, o resultado diz o que o teste apurou.
 */
export default function TestResultSelect({ value, onChange, disabled, id, className }) {
  return (
    <select
      id={id}
      className={className || 'input h-9 text-sm'}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      aria-label="Resultado do teste"
    >
      {RESULT_ORDER.map((result) => (
        <option key={result} value={result}>{RESULT_LABELS[result]}</option>
      ))}
    </select>
  )
}
