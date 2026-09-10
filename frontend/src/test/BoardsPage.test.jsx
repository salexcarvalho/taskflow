import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BoardsPage from '../pages/BoardsPage'
import { useUI } from '../context/UIContext'
import * as boardsApi from '../api/boards'

vi.mock('../context/UIContext', () => ({
  useUI: vi.fn(),
}))

vi.mock('../api/boards', () => ({
  getBoards: vi.fn(),
}))

function renderBoardsPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BoardsPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('BoardsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useUI.mockReturnValue({
      toggleFavorite: vi.fn(),
      isFavorite: vi.fn(() => false),
    })
  })

  it('mostra estado vazio quando não há quadros', async () => {
    boardsApi.getBoards.mockResolvedValue([])

    renderBoardsPage()

    expect(await screen.findByText('Nenhum quadro disponível.')).toBeInTheDocument()
  })

  it('renderiza quadros e permite favoritar', async () => {
    const toggleFavorite = vi.fn()
    useUI.mockReturnValue({
      toggleFavorite,
      isFavorite: vi.fn((type, id) => type === 'board' && id === 1),
    })
    boardsApi.getBoards.mockResolvedValue([
      { id: 1, name: 'Produto', description: 'Backlog principal', columns: [{ id: 10 }, { id: 11 }] },
    ])

    renderBoardsPage()

    expect(await screen.findByText('Produto')).toBeInTheDocument()
    expect(screen.getByText('Backlog principal')).toBeInTheDocument()
    expect(screen.getByText('2 colunas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir quadro' })).toHaveAttribute('href', '/board/1')

    fireEvent.click(screen.getByRole('button', { name: 'Favoritar quadro' }))
    expect(toggleFavorite).toHaveBeenCalledWith({
      id: 1,
      type: 'board',
      label: 'Produto',
      path: '/board/1',
    })
  })
})