import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import LegalAcceptanceModal from '../../components/legal/LegalAcceptanceModal'
import * as legalApi from '../../api/legal'

vi.mock('../../api/legal', () => ({
  acceptDocument: vi.fn(),
}))

const makePending = (overrides = {}) => ({
  document_key: 'terms_of_use',
  document_id: 1,
  title: 'Termos de Uso',
  version: '1.0',
  content: 'Conteúdo dos termos de uso.',
  ...overrides,
})

describe('LegalAcceptanceModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the first document title and version', () => {
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    expect(screen.getByText('Termos de Uso')).toBeTruthy()
    expect(screen.getByText(/Versão 1\.0/i)).toBeTruthy()
  })

  it('renders document content', () => {
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    expect(screen.getByText('Conteúdo dos termos de uso.')).toBeTruthy()
  })

  it('shows "Aceitar e entrar" when single doc', () => {
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    expect(screen.getByRole('button', { name: /aceitar e entrar/i })).toBeTruthy()
  })

  it('shows "Aceitar e continuar" when multiple docs', () => {
    const pending = [
      makePending({ document_id: 1, title: 'Termos de Uso' }),
      makePending({ document_key: 'privacy_policy', document_id: 2, title: 'Política de Privacidade' }),
    ]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    expect(screen.getByRole('button', { name: /aceitar e continuar/i })).toBeTruthy()
  })

  it('shows progress indicator when multiple docs', () => {
    const pending = [
      makePending({ document_id: 1 }),
      makePending({ document_key: 'privacy_policy', document_id: 2 }),
    ]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    expect(screen.getByText(/1 de 2/i)).toBeTruthy()
  })

  it('calls acceptDocument and onComplete after accepting single doc', async () => {
    legalApi.acceptDocument.mockResolvedValue({})
    const onComplete = vi.fn()
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={onComplete} />)

    fireEvent.click(screen.getByRole('button', { name: /aceitar e entrar/i }))
    await waitFor(() => expect(legalApi.acceptDocument).toHaveBeenCalledWith({
      legal_document_id: 1,
      user_agent: expect.any(String),
    }))
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
  })

  it('advances to next doc after accepting first of two', async () => {
    legalApi.acceptDocument.mockResolvedValue({})
    const onComplete = vi.fn()
    const pending = [
      makePending({ document_id: 1, title: 'Termos de Uso' }),
      makePending({ document_key: 'privacy_policy', document_id: 2, title: 'Política de Privacidade' }),
    ]
    render(<LegalAcceptanceModal pending={pending} onComplete={onComplete} />)
    expect(screen.getByText('Termos de Uso')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /aceitar e continuar/i }))
    await waitFor(() => expect(screen.getByText('Política de Privacidade')).toBeTruthy())
    expect(onComplete).not.toHaveBeenCalled()
  })

  it('shows error message when API call fails', async () => {
    legalApi.acceptDocument.mockRejectedValue(new Error('Network error'))
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: /aceitar e entrar/i }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toBeTruthy()
    )
    expect(screen.getByText(/Não foi possível registrar/i)).toBeTruthy()
  })

  it('disables button while loading', async () => {
    let resolve
    legalApi.acceptDocument.mockReturnValue(new Promise((res) => { resolve = res }))
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    const btn = screen.getByRole('button', { name: /aceitar e entrar/i })
    fireEvent.click(btn)
    await waitFor(() => expect(btn.disabled).toBe(true))
    resolve({})
  })

  it('renders nothing when pending is empty', () => {
    const { container } = render(<LegalAcceptanceModal pending={[]} onComplete={vi.fn()} />)
    expect(container.firstChild).toBeNull()
  })

  it('has correct role and aria attributes for accessibility', () => {
    const pending = [makePending()]
    render(<LegalAcceptanceModal pending={pending} onComplete={vi.fn()} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-labelledby')).toBe('legal-modal-title')
  })
})
