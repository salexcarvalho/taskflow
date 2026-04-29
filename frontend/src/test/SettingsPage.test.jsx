import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import SettingsPage from '../pages/SettingsPage'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as aiApi from '../api/ai'
import * as authApi from '../api/auth'
import * as notificationsApi from '../api/notifications'
import * as workspacesApi from '../api/workspaces'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../context/UIContext', () => ({
  useUI: vi.fn(),
}))

vi.mock('../api/ai', () => ({
  getAiConfig: vi.fn(),
  getAiHealth: vi.fn(),
  updateAiConfig: vi.fn(),
}))

vi.mock('../api/auth', () => ({
  setupTwoFactor: vi.fn(),
  confirmTwoFactor: vi.fn(),
  disableTwoFactor: vi.fn(),
}))

vi.mock('../api/notifications', () => ({
  getNotificationPreferences: vi.fn(),
  updateNotificationPreferences: vi.fn(),
}))

vi.mock('../api/workspaces', () => ({
  getWorkspaceSettings: vi.fn(),
  updateWorkspaceSettings: vi.fn(),
  updateWorkspace: vi.fn(),
}))

const defaultAuthValue = {
  user: { id: 1, role: 'admin', two_factor_enabled: false },
  workspaces: [{ id: 1, name: 'Workspace Atual', description: 'Desc' }],
  activeWorkspaceId: 1,
  refreshWorkspaces: vi.fn().mockResolvedValue(undefined),
}

const defaultUiValue = {
  theme: 'light',
  setTheme: vi.fn(),
  preferences: {
    focusAlert30Enabled: true,
    focusAlert60Enabled: true,
    timerAutoStart: false,
  },
  setPreference: vi.fn(),
  getWorkspaceBranding: vi.fn(() => ({
    primaryColor: '#0f766e',
    logoDataUrl: '',
    logoLightDataUrl: '',
    logoDarkDataUrl: '',
    iconDataUrl: '',
  })),
  updateWorkspaceBranding: vi.fn(),
}

function renderSettingsPage({ authOverrides = {}, uiOverrides = {}, route = '/settings' } = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  useAuth.mockReturnValue({
    ...defaultAuthValue,
    ...authOverrides,
  })

  useUI.mockReturnValue({
    ...defaultUiValue,
    ...uiOverrides,
  })

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('SettingsPage', () => {
  const originalFileReader = global.FileReader
  const originalImage = global.Image

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/settings')

    notificationsApi.getNotificationPreferences.mockResolvedValue({
      in_app_enabled: true,
      email_enabled: true,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
    })
    notificationsApi.updateNotificationPreferences.mockResolvedValue({})

    workspacesApi.getWorkspaceSettings.mockResolvedValue({
      security_preferences: null,
    })
    workspacesApi.updateWorkspaceSettings.mockResolvedValue({})
    workspacesApi.updateWorkspace.mockResolvedValue({})

    aiApi.getAiConfig.mockResolvedValue({
      provider: 'openrouter',
      base_url: 'https://openrouter.ai/api/v1',
      default_model: 'google/gemini-2.0-flash-exp-1219',
      configured: true,
      masked_api_key: 'sk-or-****',
      enabled: true,
    })
    aiApi.getAiHealth.mockResolvedValue({
      status: 'ok',
      model: 'google/gemini-2.0-flash-exp-1219',
    })
    aiApi.updateAiConfig.mockResolvedValue({})

    authApi.setupTwoFactor.mockResolvedValue({ secret: 'ABC123' })
    authApi.confirmTwoFactor.mockResolvedValue({})
    authApi.disableTwoFactor.mockResolvedValue({})
  })

  afterAll(() => {
    global.FileReader = originalFileReader
    global.Image = originalImage
  })

  it('renderiza Branding por padrão', async () => {
    renderSettingsPage()

    expect(await screen.findByText('Configurações')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Branding do workspace' })).toBeInTheDocument()
  })

  it('abre a aba indicada pela query string global', async () => {
    window.history.pushState({}, '', '/settings?tab=security')

    renderSettingsPage()

    expect(await screen.findByRole('heading', { name: 'Segurança' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Segurança' })).toHaveClass('text-white')
  })

  it('permite alternar entre as abas sem navegar para outra rota', async () => {
    const user = userEvent.setup()
    renderSettingsPage()

    await user.click(screen.getByRole('button', { name: 'Preferências' }))
    expect(await screen.findByRole('heading', { name: 'Preferências' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'IA' }))
    expect(await screen.findByRole('heading', { name: 'IA' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Segurança' }))
    expect(await screen.findByRole('heading', { name: 'Segurança' })).toBeInTheDocument()

    expect(window.location.pathname).toBe('/settings')
  })

  it('mostra bloqueio da aba de IA para quem não é super admin', async () => {
    const user = userEvent.setup()
    renderSettingsPage({
      authOverrides: {
        user: { id: 2, role: 'admin', two_factor_enabled: false },
      },
    })

    await user.click(screen.getByRole('button', { name: 'IA' }))

    expect(await screen.findByText(/disponível apenas para o Super-administrador/i)).toBeInTheDocument()
  })

  it('salva branding e mostra feedback de sucesso', async () => {
    const user = userEvent.setup()
    const refreshWorkspaces = vi.fn().mockResolvedValue(undefined)
    const updateWorkspaceBranding = vi.fn()

    renderSettingsPage({
      authOverrides: { refreshWorkspaces },
      uiOverrides: { updateWorkspaceBranding },
    })

    await user.clear(screen.getByLabelText('Nome do workspace'))
    await user.type(screen.getByLabelText('Nome do workspace'), 'Workspace QA')
    await user.click(screen.getByRole('button', { name: 'Salvar branding' }))

    await waitFor(() => {
      expect(workspacesApi.updateWorkspaceSettings).toHaveBeenCalledWith(1, expect.objectContaining({
        name: 'Workspace QA',
        branding_primary_color: '#0f766e',
      }))
    })

    expect(updateWorkspaceBranding).toHaveBeenCalled()
    expect(refreshWorkspaces).toHaveBeenCalled()
    expect(await screen.findByText('Branding salvo com sucesso.')).toBeInTheDocument()
  })

  it('abre o modal de recorte ao enviar um ícone', async () => {
    class MockFileReader {
      readAsDataURL() {
        this.onload?.({ target: { result: 'data:image/png;base64,mock-image' } })
      }
    }

    class MockImage {
      constructor() {
        this.width = 800
        this.height = 800
      }

      set src(value) {
        this._src = value
        this.onload?.()
      }
    }

    global.FileReader = MockFileReader
    global.Image = MockImage

    renderSettingsPage()

    const file = new File(['icon'], 'icon.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Ícone do sistema'), { target: { files: [file] } })

    expect(await screen.findByRole('dialog', { name: 'Recortar ícone do sistema' })).toBeInTheDocument()
    expect(screen.getByText(/O ícone é exportado em formato quadrado/i)).toBeInTheDocument()
  })
})