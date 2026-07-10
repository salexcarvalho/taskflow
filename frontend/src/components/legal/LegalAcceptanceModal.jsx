import { useState, useRef, useEffect } from 'react'
import { acceptDocument } from '../../api/legal'

/**
 * Modal de aceitação de documentos legais.
 *
 * Props:
 *  - pending   : array de PendingAcceptanceItem
 *  - onComplete: callback chamado quando todos os documentos forem aceitos
 */
export default function LegalAcceptanceModal({ pending = [], onComplete }) {
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const closeRef = useRef(null)

  const current = pending[index]
  const total = pending.length

  // Foco no botão principal ao montar / mudar de documento
  useEffect(() => {
    closeRef.current?.focus()
  }, [index])

  if (!current) return null

  async function handleAccept() {
    setLoading(true)
    setError(null)
    try {
      await acceptDocument({
        legal_document_id: current.document_id,
        user_agent: navigator.userAgent,
      })

      if (index + 1 < total) {
        setIndex((i) => i + 1)
      } else {
        onComplete?.()
      }
    } catch {
      setError('Não foi possível registrar a aceitação. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      aria-describedby="legal-modal-desc"
    >
      <div
        className="w-full max-w-lg rounded-2xl shadow-2xl flex flex-col"
        style={{
          background: 'var(--bg-surface, #ffffff)',
          border: '1px solid var(--border, #e2e8f0)',
          maxHeight: '85vh',
        }}
      >
        {/* Cabeçalho */}
        <div className="px-6 pt-6 pb-4 border-b" style={{ borderColor: 'var(--border, #e2e8f0)' }}>
          <p
            className="text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--color-primary-dark, #0e7490)' }}
          >
            {total > 1 ? `${index + 1} de ${total}` : 'Documento legal'}
          </p>
          <h2
            id="legal-modal-title"
            className="text-xl font-heading font-bold"
            style={{ color: 'var(--text-primary, #1e293b)' }}
          >
            {current.title}
          </h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted, #64748b)' }}>
            Versão {current.version}
          </p>
        </div>

        {/* Corpo com scroll */}
        <div
          id="legal-modal-desc"
          className="flex-1 overflow-y-auto px-6 py-4"
          style={{ minHeight: 0 }}
        >
          <p
            className="whitespace-pre-wrap text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary, #475569)' }}
          >
            {current.content}
          </p>
        </div>

        {/* Rodapé */}
        <div
          className="px-6 py-4 border-t flex flex-col gap-3"
          style={{ borderColor: 'var(--border, #e2e8f0)' }}
        >
          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          <p className="text-xs" style={{ color: 'var(--text-muted, #64748b)' }}>
            Ao clicar em <strong>Aceitar e continuar</strong>, você confirma que leu e concorda com
            o documento acima.
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={handleAccept}
            disabled={loading}
            className="w-full rounded-lg px-4 py-3 text-sm font-semibold text-white
              transition-colors disabled:opacity-60 disabled:cursor-not-allowed
              focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            style={{
              backgroundColor: 'var(--color-primary-dark, #0e7490)',
              '--tw-ring-color': 'var(--color-primary, #0891b2)',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--color-primary, #0891b2)' }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--color-primary-dark, #0e7490)' }}
          >
            {loading
              ? 'Registrando...'
              : index + 1 < total
              ? 'Aceitar e continuar'
              : 'Aceitar e entrar'}
          </button>
        </div>
      </div>
    </div>
  )
}
