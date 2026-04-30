import { useEffect, useState } from 'react'

export function useViaCEP(cepValue, onChange) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const cleanCep = String(cepValue || '').replace(/\D/g, '')

    if (cleanCep.length !== 8) {
      setLoading(false)
      setError(null)
      return
    }

    let cancelled = false

    const fetchAddress = async () => {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        const data = await response.json()

        if (cancelled) return

        if (data.erro) {
          setError('CEP não encontrado.')
          return
        }

        onChange({
          address_street: data.logradouro || '',
          address_district: data.bairro || '',
          address_city: data.localidade || '',
          address_state: data.uf || '',
        })
      } catch {
        if (cancelled) return
        setError('Erro ao buscar endereço.')
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchAddress()

    return () => {
      cancelled = true
    }
  }, [cepValue, onChange])

  return { loading, error }
}