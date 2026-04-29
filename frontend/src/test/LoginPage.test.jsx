import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import LoginPage from '../pages/LoginPage'
import { useAuth } from '../context/AuthContext'

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../context/BrandContext', () => ({
  useBrand: vi.fn(() => ({
    systemName: 'Sistema',
    logoUrl: '',
    logoLightUrl: '',
    logoDarkUrl: '',
    faviconUrl: '',
  })),
}))

describe('LoginPage bootstrap flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects seeded admin login to onboarding when bootstrap is pending', async () => {
    const user = userEvent.setup()
    useAuth.mockReturnValue({
      login: vi.fn().mockResolvedValue({
        user: {
          bootstrap: {
            should_complete_onboarding: true,
          },
        },
      }),
    })

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/onboarding/plans" element={<div>onboarding-route</div>} />
          <Route path="/dashboard" element={<div>dashboard-route</div>} />
        </Routes>
      </MemoryRouter>
    )

    await user.type(screen.getByLabelText('E-mail'), 'owner@acme.com')
    await user.type(screen.getByLabelText('Senha'), 'Sistema123!')
    await user.click(screen.getByRole('button', { name: 'Entrar no workspace' }))

    expect(await screen.findByText('onboarding-route')).toBeInTheDocument()
  })
})
