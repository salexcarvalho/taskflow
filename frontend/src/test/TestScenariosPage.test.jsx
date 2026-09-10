import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TestScenariosPage from '../pages/TestScenariosPage'
import { useAuth } from '../context/AuthContext'
import * as testingApi from '../api/testing'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../api/testing', () => ({
  getTestModules: vi.fn(),
  getModuleScenarios: vi.fn(),
  getTestProgress: vi.fn(),
  updateTestResult: vi.fn(),
  downloadCoverageReport: vi.fn(),
  runTestImport: vi.fn(),
}))

const MODULE_LOGIN = {
  id: 1,
  key: 'G-01',
  name: 'Login',
  app: 'gestao',
  route: '/login',
  priority: 'P0',
  e2e_coverage: 'dedicada',
  scenario_counts: { not_started: 1, passed: 1 },
  total_scenarios: 2,
}

const MODULE_DASHBOARD = {
  id: 2,
  key: 'MG-04',
  name: 'Dashboard',
  app: 'manager',
  route: '/dashboard',
  priority: 'P1',
  e2e_coverage: 'nenhuma',
  scenario_counts: { not_started: 1 },
  total_scenarios: 1,
}

function makeScenario(overrides = {}) {
  return {
    id: 10,
    title: 'Login com credenciais válidas',
    board_id: 3,
    column_id: 5,
    column_name: 'A Fazer',
    status: 'open',
    priority: 'critical',
    test: {
      task_id: 10,
      test_module_id: 1,
      module_key: 'G-01',
      module_name: 'Login',
      app: 'gestao',
      route: '/login',
      profiles: 'todos',
      priority: 'P0',
      e2e_coverage: 'dedicada',
      scenario_key: 'G-01-01',
      category: 'Caminho feliz',
      result: 'not_started',
      result_label: 'Não iniciado',
      gherkin: 'Dado que estou na tela de login\nQuando informo credenciais válidas',
    },
    ...overrides,
  }
}

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TestScenariosPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('TestScenariosPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({ activeWorkspaceId: 1, can: () => true })
    testingApi.getTestProgress.mockResolvedValue({
      total_scenarios: 3,
      executed: 1,
      execution_rate: 0.3333,
      pass_rate: 1,
      by_result: { not_started: 2, in_progress: 0, passed: 1, failed: 0, blocked: 0 },
      by_priority: { P0: { not_started: 1, passed: 1 } },
      by_app: { gestao: { not_started: 1, passed: 1 } },
      result_labels: {},
    })
    testingApi.getTestModules.mockResolvedValue([MODULE_LOGIN, MODULE_DASHBOARD])
    testingApi.getModuleScenarios.mockImplementation((key) =>
      Promise.resolve(
        key === 'G-01'
          ? [makeScenario()]
          : [
              makeScenario({
                id: 20,
                title: 'Cards carregam com dados do mês',
                test: {
                  ...makeScenario().test,
                  task_id: 20,
                  test_module_id: 2,
                  module_key: 'MG-04',
                  scenario_key: 'MG-04-01',
                  category: 'Caminho feliz',
                },
              }),
            ]
      )
    )
    testingApi.updateTestResult.mockResolvedValue({})
  })

  it('renders coverage stats and the imported modules', async () => {
    renderPage()

    expect(await screen.findByText('Login')).toBeInTheDocument()
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    // Taxa de execução vinda do agregador.
    expect(screen.getByText('33.3%')).toBeInTheDocument()
  })

  it('lists scenarios from every visible module', async () => {
    renderPage()

    expect(await screen.findByText('G-01-01')).toBeInTheDocument()
    expect(await screen.findByText('MG-04-01')).toBeInTheDocument()
  })

  it('narrows the scenario list when a module is selected', async () => {
    renderPage()

    fireEvent.click(await screen.findByText('Dashboard'))

    await waitFor(() => {
      expect(screen.queryByText('G-01-01')).not.toBeInTheDocument()
    })
    expect(screen.getByText('MG-04-01')).toBeInTheDocument()
  })

  it('sends the new result through the dedicated endpoint', async () => {
    renderPage()

    await screen.findByText('G-01-01')
    const selects = screen.getAllByLabelText('Resultado do teste')
    fireEvent.change(selects[0], { target: { value: 'passed' } })

    await waitFor(() => {
      expect(testingApi.updateTestResult).toHaveBeenCalledWith(10, 'passed')
    })
  })

  it('opens the detail modal with the gherkin block and module metadata', async () => {
    renderPage()

    fireEvent.click(await screen.findByText('Login com credenciais válidas'))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Dado que estou na tela de login/)).toBeInTheDocument()
    expect(screen.getByText('todos')).toBeInTheDocument()
  })

  it('hides the result selector when the user lacks the permission', async () => {
    useAuth.mockReturnValue({ activeWorkspaceId: 1, can: () => false })
    renderPage()

    await screen.findByText('G-01-01')
    expect(screen.queryByLabelText('Resultado do teste')).not.toBeInTheDocument()
    expect(screen.getAllByText('Não iniciado').length).toBeGreaterThan(0)
  })
})
