import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AuthShell from '../components/auth/AuthShell'
import RegisterFields from '../features/auth/register/components/RegisterFields'
import { useViaCEP } from '../features/auth/register/hooks/useViaCEP'
import { normalizeRegisterPayload, registerDefaultValues } from '../features/auth/register/utils/registerForm'
import { registerSchema } from '../features/auth/register/utils/registerSchema'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setUser, refreshWorkspaces } = useAuth()
  const [error, setError] = useState(null)
  const [accountType, setAccountType] = useState('pf')

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm({
    defaultValues: registerDefaultValues,
    resolver: zodResolver(registerSchema),
  })

  const addressZipcode = watch('address_zipcode')
  const workspaceAddressZipcode = watch('workspace_address_zipcode')

  const applyPersonalAddress = useCallback((data) => {
    Object.entries(data).forEach(([key, value]) => setValue(key, value))
  }, [setValue])

  const applyWorkspaceAddress = useCallback((data) => {
    Object.entries(data).forEach(([key, value]) => setValue(`workspace_${key}`, value))
  }, [setValue])

  const { loading: viaCepLoading, error: viaCepError } = useViaCEP(addressZipcode, applyPersonalAddress)
  const { loading: viaCepWorkspaceLoading, error: viaCepWorkspaceError } = useViaCEP(workspaceAddressZipcode, applyWorkspaceAddress)

  const onSubmit = async (data) => {
    setError(null)
    try {
      const response = await api.post('/auth/register', normalizeRegisterPayload(data))
      localStorage.setItem('access_token', response.data.access_token)
      localStorage.setItem('refresh_token', response.data.refresh_token)

      const meResponse = await api.get('/auth/me')
      setUser(meResponse.data)
      await refreshWorkspaces()
      navigate('/onboarding/plans?new=1')
    } catch (err) {
      setError(err.response?.data?.detail || 'Erro ao criar conta. Tente novamente.')
    }
  }

  return (
    <AuthShell
      eyebrow="Novo workspace"
      title="Crie sua conta"
      description="Configure seus dados principais e comece no plano gratuito em minutos."
      quote="Um bom sistema reduz atrito antes mesmo da primeira tarefa."
      quoteAuthor="Onboarding orientado por clareza"
      maxWidth="max-w-2xl"
    >
      {error ? (
        <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <RegisterFields
        accountType={accountType}
        errors={errors}
        onAccountTypeChange={setAccountType}
        onSubmit={handleSubmit(onSubmit)}
        register={register}
        viaCepError={viaCepError}
        viaCepLoading={viaCepLoading}
        viaCepWorkspaceError={viaCepWorkspaceError}
        viaCepWorkspaceLoading={viaCepWorkspaceLoading}
      />
    </AuthShell>
  )
}
