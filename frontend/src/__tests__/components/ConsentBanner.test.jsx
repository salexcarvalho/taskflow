/**
 * Component tests for ConsentBanner and ConsentSettingsPanel
 *
 * Coverage targets:
 *  - Banner appears on first visit (no prior consent)
 *  - Banner does not render when consent exists
 *  - Accept, Reject actions call the correct context methods
 *  - "Personalizar" opens ConsentSettingsPanel
 *  - ConsentSettingsPanel Save / Reject all actions
 *  - CookiePreferencesLink reopens the banner
 *  - Accessibility: role, aria attributes, button labels
 *  - Keyboard navigation (buttons are focusable)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { clearConsent, writeConsent, acceptAllConsent } from '../../lib/consent'

// ── mock ConsentContext ──────────────────────────────────────────────────────

const mockAcceptAll = vi.fn()
const mockRejectAll = vi.fn()
const mockUpdateConsent = vi.fn()
const mockReopenConsent = vi.fn()

let mockBannerVisible = true
let mockConsent = null

vi.mock('../../context/ConsentContext', () => ({
  useConsent: () => ({
    consent: mockConsent,
    bannerVisible: mockBannerVisible,
    acceptAll: mockAcceptAll,
    rejectAll: mockRejectAll,
    updateConsent: mockUpdateConsent,
    reopenConsent: mockReopenConsent,
  }),
}))

// ── imports (after mock setup) ───────────────────────────────────────────────

import ConsentBanner from '../../components/consent/ConsentBanner'
import ConsentSettingsPanel from '../../components/consent/ConsentSettingsPanel'
import CookiePreferencesLink from '../../components/consent/CookiePreferencesLink'

// ── setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorage.clear()
  mockBannerVisible = true
  mockConsent = null
  mockAcceptAll.mockClear()
  mockRejectAll.mockClear()
  mockUpdateConsent.mockClear()
  mockReopenConsent.mockClear()
})

afterEach(() => {
  clearConsent()
  vi.restoreAllMocks()
})

// ── ConsentBanner ─────────────────────────────────────────────────────────────

describe('ConsentBanner', () => {
  it('renders when bannerVisible is true', () => {
    render(<ConsentBanner />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('renders the title text', () => {
    render(<ConsentBanner />)
    expect(screen.getByText('Privacidade e Cookies')).toBeInTheDocument()
  })

  it('does not render when bannerVisible is false', () => {
    mockBannerVisible = false
    render(<ConsentBanner />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('has correct ARIA attributes', () => {
    render(<ConsentBanner />)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('aria-labelledby', 'consent-banner-title')
    expect(dialog).toHaveAttribute('aria-describedby', 'consent-banner-desc')
  })

  it('calls acceptAll when "Aceitar todos" is clicked', () => {
    render(<ConsentBanner />)
    fireEvent.click(screen.getByRole('button', { name: /aceitar todos/i }))
    expect(mockAcceptAll).toHaveBeenCalledOnce()
  })

  it('calls rejectAll when "Rejeitar" is clicked', () => {
    render(<ConsentBanner />)
    fireEvent.click(screen.getByRole('button', { name: /rejeitar todos/i }))
    expect(mockRejectAll).toHaveBeenCalledOnce()
  })

  it('shows ConsentSettingsPanel when "Personalizar" is clicked', () => {
    render(<ConsentBanner />)
    fireEvent.click(screen.getByRole('button', { name: /personalizar/i }))
    expect(screen.getByRole('dialog', { name: /preferências de cookies/i })).toBeInTheDocument()
  })

  it('renders the Privacy Policy link', () => {
    render(<ConsentBanner />)
    expect(screen.getByRole('link', { name: /política de privacidade/i })).toBeInTheDocument()
  })

  it('all action buttons have accessible names', () => {
    render(<ConsentBanner />)
    const buttons = screen.getAllByRole('button')
    for (const btn of buttons) {
      const name = btn.getAttribute('aria-label') || btn.textContent
      expect(name?.trim().length).toBeGreaterThan(0)
    }
  })
})

// ── ConsentSettingsPanel ──────────────────────────────────────────────────────

describe('ConsentSettingsPanel', () => {
  it('renders the settings dialog', () => {
    render(<ConsentSettingsPanel />)
    expect(screen.getByRole('dialog', { name: /preferências de cookies/i })).toBeInTheDocument()
  })

  it('renders a toggle for the analytics category', () => {
    render(<ConsentSettingsPanel />)
    expect(screen.getByRole('switch', { name: /análise e monitoramento/i })).toBeInTheDocument()
  })

  it('shows "Sempre ativo" badge for necessary category', () => {
    render(<ConsentSettingsPanel />)
    expect(screen.getByText('Sempre ativo')).toBeInTheDocument()
  })

  it('the necessary toggle is disabled', () => {
    render(<ConsentSettingsPanel />)
    const necessary = screen.getByRole('switch', { name: /necessários/i })
    expect(necessary).toBeDisabled()
  })

  it('the analytics toggle is not disabled', () => {
    render(<ConsentSettingsPanel />)
    const analytics = screen.getByRole('switch', { name: /análise e monitoramento/i })
    expect(analytics).not.toBeDisabled()
  })

  it('toggling analytics changes aria-checked', () => {
    render(<ConsentSettingsPanel />)
    const analytics = screen.getByRole('switch', { name: /análise e monitoramento/i })
    expect(analytics).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(analytics)
    expect(analytics).toHaveAttribute('aria-checked', 'true')
  })

  it('calls updateConsent with current categories on save', () => {
    render(<ConsentSettingsPanel />)
    fireEvent.click(screen.getByRole('button', { name: /salvar preferências/i }))
    expect(mockUpdateConsent).toHaveBeenCalledOnce()
    const [categories] = mockUpdateConsent.mock.calls[0]
    expect(categories.necessary).toBe(true)
  })

  it('calls rejectAll when "Rejeitar todos" is clicked', () => {
    render(<ConsentSettingsPanel />)
    fireEvent.click(screen.getByRole('button', { name: /rejeitar todos/i }))
    expect(mockRejectAll).toHaveBeenCalledOnce()
  })

  it('initialises analytics toggle from stored consent (accepted)', () => {
    acceptAllConsent()
    render(<ConsentSettingsPanel />)
    const analytics = screen.getByRole('switch', { name: /análise e monitoramento/i })
    expect(analytics).toHaveAttribute('aria-checked', 'true')
  })

  it('initialises analytics toggle from stored consent (rejected)', () => {
    writeConsent({ analytics: false })
    render(<ConsentSettingsPanel />)
    const analytics = screen.getByRole('switch', { name: /análise e monitoramento/i })
    expect(analytics).toHaveAttribute('aria-checked', 'false')
  })

  it('calls onBack when back button is clicked', () => {
    const onBack = vi.fn()
    render(<ConsentSettingsPanel onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: /voltar/i }))
    expect(onBack).toHaveBeenCalledOnce()
  })
})

// ── CookiePreferencesLink ─────────────────────────────────────────────────────

describe('CookiePreferencesLink', () => {
  it('renders a button with "Preferências de Cookies" label', () => {
    render(<CookiePreferencesLink />)
    expect(screen.getByRole('button', { name: /preferências de cookies/i })).toBeInTheDocument()
  })

  it('calls reopenConsent on click', () => {
    render(<CookiePreferencesLink />)
    fireEvent.click(screen.getByRole('button', { name: /preferências de cookies/i }))
    expect(mockReopenConsent).toHaveBeenCalledOnce()
  })
})
