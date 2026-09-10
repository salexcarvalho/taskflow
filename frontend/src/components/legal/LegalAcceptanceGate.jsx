import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { getAcceptanceStatus } from '../../api/legal'
import LegalAcceptanceModal from './LegalAcceptanceModal'

/**
 * Componente global que verifica se o usuário autenticado precisa aceitar
 * documentos legais e exibe o modal correspondente.
 *
 * Deve ser renderizado dentro de AuthProvider, fora do Layout.
 */
const ACCEPTANCE_STATUS_POLL_INTERVAL_MS = 5 * 60 * 1000

export default function LegalAcceptanceGate() {
  const { user } = useAuth()
  const [pending, setPending] = useState([])
  const [checking, setChecking] = useState(false)
  const [statusError, setStatusError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!user) {
      setPending([])
      setChecking(false)
      setStatusError('')
      return undefined
    }

    let cancelled = false

    function checkAcceptanceStatus(blocking = false) {
      if (blocking) setChecking(true)
      setStatusError('')
      getAcceptanceStatus()
        .then((data) => {
          if (cancelled) return
          setPending(data.requires_acceptance ? data.pending : [])
        })
        .catch(() => {
          if (!cancelled) setStatusError('Não foi possível verificar os documentos legais pendentes.')
        })
        .finally(() => {
          if (!cancelled && blocking) setChecking(false)
        })
    }

    checkAcceptanceStatus(true)
    const intervalId = window.setInterval(() => checkAcceptanceStatus(false), ACCEPTANCE_STATUS_POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [retryKey, user])

  if (!user) return null

  if (checking || statusError) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="alertdialog" aria-modal="true">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
          <h2 className="text-lg font-bold text-slate-900">Verificação de acesso</h2>
          <p className="mt-2 text-sm text-slate-600">
            {checking ? 'Verificando documentos legais...' : statusError}
          </p>
          {statusError ? (
            <button type="button" className="btn btn-primary mt-5" onClick={() => setRetryKey((value) => value + 1)}>
              Tentar novamente
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  if (pending.length === 0) return null

  return (
    <LegalAcceptanceModal
      pending={pending}
      onComplete={() => setPending([])}
    />
  )
}
