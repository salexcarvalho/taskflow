import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'

const STORAGE_KEY = 'tf_support_content'

function getStoredContent() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

const DEFAULTS = {
  help: 'Para obter suporte, entre em contato com o administrador do sistema.\n\nRecursos disponíveis:\n• Documentação interna\n• Manual do usuário\n• Treinamentos agendados',
  privacy: 'A Política de Privacidade ainda não foi configurada pelo administrador.\n\nEntre em contato com o responsável do sistema para mais informações.',
  terms: 'Os Termos de Uso ainda não foram configurados pelo administrador.\n\nEntre em contato com o responsável do sistema para mais informações.',
}

const TABS = [
  { key: 'help', label: 'Ajuda' },
  { key: 'privacy', label: 'Privacidade' },
  { key: 'terms', label: 'Termos' },
]

export default function SupportWidget() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('help')
  const content = getStoredContent()
  const { activeWorkspaceId } = useAuth()
  const { getWorkspaceBranding, getWorkspaceLogo } = useUI()
  const systemName = getWorkspaceBranding(activeWorkspaceId)?.systemName || 'TaskFlow'
  const logoLight = getWorkspaceLogo(activeWorkspaceId, 'light')

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {open && (
        <div
          className="mb-3 w-80 overflow-hidden rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-[0_24px_56px_-16px_rgba(10,28,28,0.55)]"
          role="dialog"
          aria-label="Painel de suporte"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[color:var(--color-primary-dark)] to-[color:var(--color-primary)] px-4 py-3">
            <div>
              <p className="text-sm font-bold text-white">
                {logoLight ? (
                  <img src={logoLight} alt={systemName} className="h-5 object-contain" />
                ) : (
                  `Suporte ${systemName}`
                )}
              </p>
              <p className="text-xs text-cyan-100/90">Como podemos ajudar?</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-lg p-1 text-white/70 transition hover:bg-white/20 hover:text-white"
              aria-label="Fechar suporte"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex gap-0.5 border-b border-[color:var(--border)] px-3 pt-2">
            {TABS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`cursor-pointer rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  tab === key
                    ? 'border-b-2 border-[color:var(--color-primary)] text-[color:var(--color-primary-dark)]'
                    : 'text-[color:var(--text-muted)] hover:text-[color:var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-52 overflow-y-auto px-4 py-3">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--text-secondary)]">
              {content[tab] || DEFAULTS[tab]}
            </p>
          </div>

          <div className="border-t border-[color:var(--border)] px-4 py-3">
            <a
              href="mailto:suporte@taskflow.io"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[color:var(--text-primary)] transition-colors hover:bg-[color:var(--bg-soft)]"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              Enviar mensagem
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Fechar suporte' : 'Abrir suporte'}
        className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[color:var(--color-primary-dark)] to-[color:var(--color-primary)] text-white shadow-[0_8px_28px_-6px_rgba(10,93,89,0.65)] transition-transform hover:scale-105 hover:shadow-[0_12px_34px_-6px_rgba(10,93,89,0.72)] active:scale-95"
      >
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-6 w-6" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        )}
      </button>
    </div>
  )
}
