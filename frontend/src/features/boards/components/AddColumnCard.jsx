import { Card } from '../../../components/ui'
import { taskStatusOptions } from '../../../constants/taskMeta'

export default function AddColumnCard({ columnDraft, columnFeedback, isPending, onChangeDraft, onSubmit }) {
  return (
    <Card>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">Adicionar coluna</h2>
          <p className="mt-1 text-sm text-slate-500">
            Crie quantas colunas precisar e vincule cada uma ao status que a tarefa deve assumir quando for movida.
          </p>
        </div>

        <form className="grid w-full gap-3 md:grid-cols-[1.6fr_1fr_auto_auto] lg:max-w-4xl" onSubmit={onSubmit}>
          <input
            className="input"
            placeholder="Nome da nova coluna"
            value={columnDraft.name}
            onChange={(event) => onChangeDraft({ name: event.target.value })}
          />
          <select
            className="input"
            value={columnDraft.status}
            onChange={(event) => onChangeDraft({ status: event.target.value })}
          >
            {taskStatusOptions
              .filter((option) => option.value !== 'cancelled')
              .map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
          </select>
          <input
            type="color"
            className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-2"
            value={columnDraft.color}
            onChange={(event) => onChangeDraft({ color: event.target.value })}
            aria-label="Cor da coluna"
          />
          <button className="btn btn-primary btn-lg" type="submit" disabled={isPending || !columnDraft.name.trim()}>
            {isPending ? 'Adicionando...' : 'Adicionar'}
          </button>
        </form>
      </div>

      {columnFeedback ? (
        <p className={`mt-3 text-sm ${columnFeedback.includes('adicionada') ? 'text-emerald-700' : 'text-rose-700'}`}>
          {columnFeedback}
        </p>
      ) : null}
    </Card>
  )
}