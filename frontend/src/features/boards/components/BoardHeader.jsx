import { Card, StarIcon } from '../../../components/ui'
import { DEFAULT_PRIMARY_COLOR } from '../../../lib/branding'

export default function BoardHeader({ board, isFavorite, onToggleFavorite, totalColumns, totalTasks }) {
  return (
    <Card soft className="page-hero">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="h-10 w-1.5 rounded-full"
            style={{ backgroundColor: board.color || DEFAULT_PRIMARY_COLOR }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-heading font-bold text-slate-900">{board.name}</h1>
            {board.description ? <p className="mt-1 text-slate-600">{board.description}</p> : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite({ id: board.id, type: 'board', label: board.name, path: `/board/${board.id}` })}
          className="rounded-full border border-slate-200 p-3 text-slate-600 hover:bg-[color:var(--bg-soft)]"
          aria-label={isFavorite('board', board.id) ? 'Remover board dos favoritos' : 'Favoritar board'}
        >
          <StarIcon className="h-4 w-4" filled={isFavorite('board', board.id)} />
        </button>
      </div>

      <div className="mt-4 inline-flex items-center rounded-full border border-slate-200 bg-[color:var(--bg-surface)] px-3 py-2 text-sm text-slate-600">
        <span className="tabular-nums font-semibold text-slate-900">{totalTasks}</span>
        <span className="ml-1">tarefas em {totalColumns} colunas.</span>
      </div>
    </Card>
  )
}