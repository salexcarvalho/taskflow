import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import * as boardsApi from '../api/boards'
import { useUI } from '../context/UIContext'
import { Button, Card, BoardIcon } from '../components/ui'

export default function BoardsPage() {
  const { data: boards = [], isLoading } = useQuery({
    queryKey: ['boards'],
    queryFn: boardsApi.getBoards,
  })
  const { toggleFavorite, isFavorite } = useUI()

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Gestão de fluxo</p>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Quadros</h1>
          <p className="text-slate-600">Gerencie projetos e fluxos de trabalho do workspace ativo.</p>
        </div>
        <Button as={Link} to="/tasks" variant="secondary">
          Ver tarefas
        </Button>
      </Card>

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando quadros...</p>
        </Card>
      ) : boards.length === 0 ? (
        <Card className="text-center text-slate-600">Nenhum quadro disponível.</Card>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {boards.map((board, index) => (
            <Card key={board.id} className="interactive-lift">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[color:var(--color-primary-light)] text-lg font-heading font-bold text-[color:var(--color-primary-dark)]">
                    {board.name?.[0]?.toUpperCase() || 'B'}
                  </span>
                  <h2 className="truncate text-xl font-heading font-semibold text-slate-900">{board.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">{board.description || 'Sem descrição'}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleFavorite({
                      id: board.id,
                      type: 'board',
                      label: board.name,
                      path: `/board/${board.id}`,
                    })
                  }
                  className="text-slate-300 hover:text-amber-500"
                  aria-label="Favoritar quadro"
                >
                  {isFavorite('board', board.id) ? '★' : '☆'}
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
                <span>{board.columns?.length || 0} colunas</span>
                <span className="rounded-full bg-[color:var(--bg-elevated)] px-2 py-1 text-xs font-semibold">
                  {index % 2 === 0 ? 'Ativo' : 'Em espera'}
                </span>
              </div>

              <div className="mt-4 flex justify-end">
                <Button
                  as={Link}
                  to={`/board/${board.id}`}
                  size="sm"
                  variant="secondary"
                  className="h-10 w-10 p-0"
                  startIcon={BoardIcon}
                  aria-label="Abrir quadro"
                />
              </div>
            </Card>
          ))}
        </section>
      )}
    </div>
  )
}
