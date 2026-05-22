import { useEffect, useRef, useState } from 'react'
import { useConsent } from '../../context/ConsentContext'
import ConsentSettingsPanel from './ConsentSettingsPanel'

/**
 * ConsentBanner
 *
 * LGPD-compliant consent banner. Appears on first visit (or after consent expires).
 * Accessible: keyboard-navigable, focus-managed, ARIA-labelled.
 * Does NOT fire any tracking event — tracking is initiated only after acceptance.
 */
export default function ConsentBanner() {
  const { bannerVisible, acceptAll, rejectAll } = useConsent()
  const [showSettings, setShowSettings] = useState(false)
  const acceptBtnRef = useRef(null)

  // Move focus to the first action button when the banner appears
  useEffect(() => {
    if (bannerVisible && !showSettings) {
      acceptBtnRef.current?.focus()
    }
  }, [bannerVisible, showSettings])

  if (!bannerVisible) return null

  if (showSettings) {
    return <ConsentSettingsPanel onBack={() => setShowSettings(false)} />
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-banner-title"
      aria-describedby="consent-banner-desc"
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-2xl"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 lg:px-8">
        {/* Text */}
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
          <span className="mt-0.5 shrink-0 text-xl sm:mt-0" aria-hidden="true">
            🍪
          </span>
          <div>
            <p
              id="consent-banner-title"
              className="text-sm font-semibold text-[color:var(--text-primary)]"
            >
              Privacidade e Cookies
            </p>
            <p id="consent-banner-desc" className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              Usamos cookies e ferramentas de análise para melhorar sua experiência. Você pode
              aceitar, rejeitar ou personalizar suas preferências.{' '}
              <a
                href="/privacy"
                className="font-medium underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)]"
                target="_blank"
                rel="noopener noreferrer"
              >
                Política de Privacidade
              </a>
            </p>
          </div>
          {/* Icon on the right — requested via "Insira um ícone a direita" */}
          <span
            className="ml-auto hidden shrink-0 text-2xl opacity-20 sm:block"
            aria-hidden="true"
          >
            🔒
          </span>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-wrap gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="rounded-lg border border-[color:var(--border)] px-4 py-2 text-xs font-semibold text-[color:var(--text-secondary)] transition-colors hover:bg-[color:var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)]"
            aria-label="Personalizar preferências de cookies"
          >
            Personalizar
          </button>
          <button
            type="button"
            onClick={rejectAll}
            className="rounded-lg border border-[color:var(--border)] px-4 py-2 text-xs font-semibold text-[color:var(--text-secondary)] transition-colors hover:bg-[color:var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)]"
            aria-label="Rejeitar todos os cookies opcionais"
          >
            Rejeitar
          </button>
          <button
            ref={acceptBtnRef}
            type="button"
            onClick={acceptAll}
            className="rounded-lg bg-[color:var(--color-primary-dark)] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)] focus-visible:ring-offset-2"
            aria-label="Aceitar todos os cookies"
          >
            Aceitar todos
          </button>
        </div>
      </div>
    </div>
  )
}
