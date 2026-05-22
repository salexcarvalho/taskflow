import { useEffect, useRef, useState } from 'react'
import { useConsent } from '../../context/ConsentContext'
import { CONSENT_CATEGORIES, readConsent } from '../../lib/consent'

/**
 * ConsentSettingsPanel
 *
 * Allows the user to configure consent by category.
 * Required categories are shown as always-on and cannot be toggled.
 * Accessible: role=dialog, ARIA labels, keyboard navigable.
 *
 * @param {{ onBack?: () => void }} props
 */
export default function ConsentSettingsPanel({ onBack }) {
  const { updateConsent, rejectAll } = useConsent()

  // Initialise toggles from the stored consent (fallback: only necessary=true)
  const [categories, setCategories] = useState(() => {
    const stored = readConsent()
    return Object.fromEntries(
      Object.keys(CONSENT_CATEGORIES).map((key) => [
        key,
        key === 'necessary' ? true : (stored?.categories?.[key] ?? false),
      ]),
    )
  })

  const saveBtnRef = useRef(null)

  useEffect(() => {
    saveBtnRef.current?.focus()
  }, [])

  function toggle(key) {
    if (CONSENT_CATEGORIES[key]?.required) return
    setCategories((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function handleSave() {
    updateConsent(categories)
  }

  function handleRejectAll() {
    rejectAll()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-settings-title"
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-2xl"
    >
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mr-1 rounded-lg p-1.5 text-[color:var(--text-muted)] hover:bg-[color:var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)]"
              aria-label="Voltar ao banner principal"
            >
              ←
            </button>
          )}
          <h2
            id="consent-settings-title"
            className="flex-1 text-base font-semibold text-[color:var(--text-primary)]"
          >
            Preferências de Cookies
          </h2>
          <span aria-hidden="true" className="text-xl opacity-25">🍪</span>
        </div>

        <p className="mb-5 text-xs text-[color:var(--text-muted)]">
          Escolha quais categorias de cookies você aceita. Cookies necessários não podem ser
          desativados pois são essenciais para o funcionamento da plataforma.
        </p>

        <ul className="space-y-3" aria-label="Categorias de cookies">
          {Object.entries(CONSENT_CATEGORIES).map(([key, meta]) => (
            <li
              key={key}
              className="flex items-start justify-between gap-4 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[color:var(--text-primary)]">
                  {meta.label}
                  {meta.required && (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Sempre ativo
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">{meta.description}</p>
              </div>

              {/* Toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={categories[key]}
                aria-label={`${categories[key] ? 'Desativar' : 'Ativar'} ${meta.label}`}
                disabled={meta.required}
                onClick={() => toggle(key)}
                className={[
                  'relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)] focus-visible:ring-offset-1',
                  meta.required
                    ? 'cursor-not-allowed bg-slate-300'
                    : categories[key]
                      ? 'bg-teal-600'
                      : 'bg-slate-300',
                ].join(' ')}
              >
                <span
                  className={[
                    'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                    categories[key] ? 'translate-x-4' : 'translate-x-0.5',
                  ].join(' ')}
                />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRejectAll}
            className="rounded-lg border border-[color:var(--border)] px-4 py-2 text-xs font-semibold text-[color:var(--text-secondary)] transition-colors hover:bg-[color:var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)]"
            aria-label="Rejeitar todos os cookies opcionais"
          >
            Rejeitar todos
          </button>
          <button
            ref={saveBtnRef}
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-[color:var(--color-primary-dark)] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary-dark)] focus-visible:ring-offset-2"
            aria-label="Salvar preferências de cookies"
          >
            Salvar preferências
          </button>
        </div>
      </div>
    </div>
  )
}
