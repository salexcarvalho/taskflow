import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ProtectedLayout } from '../App'
import { useAuth } from '../context/AuthContext'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../components/layout/Layout', () => ({
  default: ({ children }) => <div data-testid="layout-shell">{children}</div>,
}))

describe('ProtectedLayout bootstrap guard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects protected routes to onboarding when bootstrap is pending', async () => {
    useAuth.mockReturnValue({
      user: { id: 1 },
      loading: false,
      requiresBootstrapOnboarding: true,
    })

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<ProtectedLayout />}>
            <Route path="/dashboard" element={<div>dashboard</div>} />
            <Route path="/onboarding/plans" element={<div>onboarding</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    expect(await screen.findByText('onboarding')).toBeInTheDocument()
  })
})