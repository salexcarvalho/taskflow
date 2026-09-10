import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import * as authApi from '../api/auth'

vi.mock('../api/auth', () => ({
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
}))

vi.mock('../context/BrandContext', () => ({
  useBrand: () => ({ systemName: 'TaskFlow', logoUrl: '', logoLightUrl: '' }),
}))

describe('password recovery', () => {
  beforeEach(() => vi.clearAllMocks())

  it('requests a reset email before showing the confirmation', async () => {
    authApi.forgotPassword.mockResolvedValue({ message: 'ok' })
    const user = userEvent.setup()
    render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>)

    await user.type(screen.getByLabelText('E-mail'), 'user@example.com')
    await user.click(screen.getByRole('button', { name: /enviar link/i }))

    expect(authApi.forgotPassword).toHaveBeenCalledWith('user@example.com')
    expect(await screen.findByText(/e-mail enviado/i)).toBeInTheDocument()
  })

  it('submits the reset token and new password', async () => {
    authApi.resetPassword.mockResolvedValue({ message: 'ok' })
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/reset-password?token=reset-token']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>
    )

    await user.type(screen.getByLabelText('Nova senha'), 'new-password-123')
    await user.type(screen.getByLabelText('Confirmar senha'), 'new-password-123')
    await user.click(screen.getByRole('button', { name: /redefinir senha/i }))

    expect(authApi.resetPassword).toHaveBeenCalledWith({
      token: 'reset-token',
      newPassword: 'new-password-123',
    })
    expect(await screen.findByText(/senha redefinida com sucesso/i)).toBeInTheDocument()
  })
})
