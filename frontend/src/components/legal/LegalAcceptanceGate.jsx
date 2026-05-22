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
export default function LegalAcceptanceGate() {
  const { user } = useAuth()
  const [pending, setPending] = useState(null) // null = ainda não carregou

  useEffect(() => {
    if (!user) {
      setPending(null)
      return
    }

    let cancelled = false
    getAcceptanceStatus()
      .then((data) => {
        if (cancelled) return
        setPending(data.requires_acceptance ? data.pending : [])
      })
      .catch(() => {
        if (!cancelled) setPending([])
      })

    return () => {
      cancelled = true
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
