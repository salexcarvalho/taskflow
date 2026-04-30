import { useEffect, useState } from 'react'

export function useViaCEP(cepValue, onChange) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!cepValue || cepValue.replace(/\D/g, '').length < 8) return

    const fetchAddress = async () => {
      setLoading(true)
      setError(null)
      try {
        const cleanCep = cepValue.replace(/\D/g, '')
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        const data = await response.json()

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
        setError('Erro ao buscar endereço.')
      } finally {
        setLoading(false)
      }
    }

    fetchAddress()
  }, [cepValue, onChange])

  return { loading, error }
}