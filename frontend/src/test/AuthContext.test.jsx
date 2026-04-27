import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider, useAuth } from '../context/AuthContext'
import * as authApi from '../api/auth'
import * as workspacesApi from '../api/workspaces'

vi.mock('../api/auth', () => ({
  getMe: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}))

vi.mock('../api/workspaces', () => ({
  getWorkspaces: vi.fn(),
}))

function Probe() {
  const { activeWorkspaceId, requiresBootstrapOnboarding } = useAuth()

  return (
    <div>
      <span>{`active:${activeWorkspaceId}`}</span>
      <span>{`requires:${String(requiresBootstrapOnboarding)}`}</span>
    </div>
  )
}

describe('AuthProvider bootstrap flow', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('preserves active workspace already chosen by the user and exposes onboarding requirement', async () => {
    localStorage.setItem('access_token', 'token')
    localStorage.setItem('active_workspace_id', '11')

    authApi.getMe.mockResolvedValue({
      id: 7,
      name: 'Seed Admin',
      bootstrap: {
        default_workspace_id: 22,
        should_complete_onboarding: true,
      },
    })
    workspacesApi.getWorkspaces.mockResolvedValue([
      { id: 11, name: 'Workspace 11' },
      { id: 22, name: 'Workspace 22' },
    ])

    render(
      <MemoryRouter>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('active:11')).toBeInTheDocument()
    expect(screen.getByText('requires:true')).toBeInTheDocument()
  })

  it('uses bootstrap default workspace when there is no current workspace in storage', async () => {
    localStorage.setItem('access_token', 'token')

    authApi.getMe.mockResolvedValue({
      id: 7,
      name: 'Seed Admin',
      bootstrap: {
        default_workspace_id: 22,
        should_complete_onboarding: true,
      },
    })
    workspacesApi.getWorkspaces.mockResolvedValue([
      { id: 11, name: 'Workspace 11' },
      { id: 22, name: 'Workspace 22' },
    ])

    render(
      <MemoryRouter>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('active:22')).toBeInTheDocument()
    expect(screen.getByText('requires:true')).toBeInTheDocument()
  })
})