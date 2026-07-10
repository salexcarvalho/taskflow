import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LegalAcceptanceGate from '../components/legal/LegalAcceptanceGate'
import { useAuth } from '../context/AuthContext'
import { getAcceptanceStatus } from '../api/legal'

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('../api/legal', () => ({
  getAcceptanceStatus: vi.fn(),
  acceptDocument: vi.fn(),
}))

describe('LegalAcceptanceGate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuth.mockReturnValue({ user: { id: 1 } })
  })

  it('fails closed when acceptance status cannot be loaded', async () => {
    getAcceptanceStatus.mockRejectedValue(new Error('offline'))

    render(<LegalAcceptanceGate />)

    expect(await screen.findByText(/não foi possível verificar/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument()
  })

  it('removes the blocking state when no acceptance is pending', async () => {
    getAcceptanceStatus.mockResolvedValue({ requires_acceptance: false, pending: [] })

    const { container } = render(<LegalAcceptanceGate />)

    await screen.findByText(/verificando documentos legais/i)
    await vi.waitFor(() => expect(container.firstChild).toBeNull())
  })
})
