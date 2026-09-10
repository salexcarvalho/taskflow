import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ProjectsPage from '../pages/ProjectsPage'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as clientsApi from '../api/clients'
import * as projectsApi from '../api/projects'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../context/UIContext', () => ({
  useUI: vi.fn(),
}))

vi.mock('../api/clients', () => ({
  getClients: vi.fn(),
}))

vi.mock('../api/projects', () => ({
  getProjects: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}))

vi.mock('../components/ai/AiFieldAssistButton', () => ({
  default: () => null,
}))

function renderProjectsPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProjectsPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('ProjectsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({
      activeWorkspaceId: 1,
    })
    useUI.mockReturnValue({
      toggleFavorite: vi.fn(),
      isFavorite: vi.fn(() => false),
    })
    clientsApi.getClients.mockResolvedValue([])
    projectsApi.createProject.mockResolvedValue({})
    projectsApi.updateProject.mockResolvedValue({})
    projectsApi.deleteProject.mockResolvedValue({})
  })

  it('mostra estado vazio quando não há projetos', async () => {
    projectsApi.getProjects.mockResolvedValue([])

    renderProjectsPage()

    expect(await screen.findByText('Nenhum projeto criado.')).toBeInTheDocument()
    expect(screen.getByText('Comece adicionando seus primeiros projetos.')).toBeInTheDocument()
  })

  it('renderiza projeto e permite favoritar', async () => {
    const toggleFavorite = vi.fn()
    useUI.mockReturnValue({
      toggleFavorite,
      isFavorite: vi.fn((type, id) => type === 'plan' && id === 9),
    })
    projectsApi.getProjects.mockResolvedValue([
      {
        id: 9,
        title: 'Expansão QA',
        description: 'Cobertura dos fluxos críticos.',
        status: 'active',
        priority: 'high',
        progress_percentage: 64,
        start_date: '2026-04-01',
        end_date: '2026-04-30',
        client_name: 'Acme',
        budget: 1200,
        tags: ['qa', 'frontend'],
        color: '#0f766e',
        icon: '🚀',
      },
    ])

    renderProjectsPage()

    expect(await screen.findByText('🚀 Expansão QA')).toBeInTheDocument()
    expect(screen.getByText('Cobertura dos fluxos críticos.')).toBeInTheDocument()
    expect(screen.getByText('64%')).toBeInTheDocument()
    expect(screen.getByText(/Cliente:/)).toBeInTheDocument()
    expect(screen.getByText(/Budget:/)).toBeInTheDocument()
    expect(screen.getByText(/Tags: qa, frontend/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Favoritar projeto' }))
    expect(toggleFavorite).toHaveBeenCalledWith({
      id: 9,
      type: 'plan',
      label: 'Expansão QA',
      path: '/projects',
    })
  })
})