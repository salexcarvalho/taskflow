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
  const [pending, setPending] = useState(null) // null = ainda não carregou

  useEffect(() => {
    if (!user) {
      setPending(null)
      return undefined
    }

    let cancelled = false

    function checkAcceptanceStatus() {
      getAcceptanceStatus()
        .then((data) => {
          if (cancelled) return
          setPending(data.requires_acceptance ? data.pending : [])
        })
        .catch(() => {
          if (!cancelled) setPending((prev) => prev ?? [])
        })
    }

    checkAcceptanceStatus()
    const intervalId = window.setInterval(checkAcceptanceStatus, ACCEPTANCE_STATUS_POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [user])

  if (!user || !pending || pending.length === 0) return null

  return (
    <LegalAcceptanceModal
      pending={pending}
      onComplete={() => setPending([])}
    />
  )
}
