import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import AuthShell from '../components/auth/AuthShell'

function useViaCEP(cepValue, onChange) {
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

function InputField({ id, label, type = 'text', placeholder, register, error, maxLength }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--text-secondary)]">
        {label}
      </label>
      <input
        id={id}
        type={type}
        maxLength={maxLength}
        className="input"
        placeholder={placeholder}
        {...register}
      />
      {error ? <p className="mt-1 text-xs text-rose-600">{error.message}</p> : null}
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <div className="mt-2 border-t border-[color:var(--border)] pt-4">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--color-primary-dark)]">
        {children}
      </h3>
    </div>
  )
}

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
    defaultValues: {
      name: '',
      email: '',
      password: '',
      cpf: '',
      phone_primary: '',
      phone_secondary: '',
      address_zipcode: '',
      address_street: '',
      address_number: '',
      address_complement: '',
      address_district: '',
      address_city: '',
      address_state: '',
      workspace_name: '',
      legal_name: '',
      cnpj: '',
      billing_email: '',
      workspace_phone_primary: '',
      workspace_phone_secondary: '',
      workspace_address_zipcode: '',
      workspace_address_street: '',
      workspace_address_number: '',
      workspace_address_complement: '',
      workspace_address_district: '',
      workspace_address_city: '',
      workspace_address_state: '',
    },
  })

  const addressZipcode = watch('address_zipcode')
  const workspaceAddressZipcode = watch('workspace_address_zipcode')

  const { loading: viaCepLoading, error: viaCepError } = useViaCEP(addressZipcode, (data) => {
    Object.entries(data).forEach(([key, value]) => setValue(key, value))
  })

  const { loading: viaCepWorkspaceLoading, error: viaCepWorkspaceError } = useViaCEP(workspaceAddressZipcode, (data) => {
    Object.entries(data).forEach(([key, value]) => setValue(`workspace_${key}`, value))
  })

  const onSubmit = async (data) => {
    setError(null)
    try {
      const normalizedData = Object.fromEntries(
        Object.entries(data).map(([key, value]) => {
          if (typeof value !== 'string') return [key, value]
          const trimmed = value.trim()
          if (key === 'name' || key === 'email' || key === 'password') return [key, trimmed]
          return [key, trimmed === '' ? null : trimmed]
        })
      )

      const response = await api.post('/auth/register', normalizedData)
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

      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-1">
        <button
          type="button"
          onClick={() => setAccountType('pf')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            accountType === 'pf'
              ? 'bg-[color:var(--bg-surface)] text-[color:var(--text-primary)] shadow-sm'
              : 'text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]'
          }`}
        >
          Pessoa física
        </button>
        <button
          type="button"
          onClick={() => setAccountType('pj')}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            accountType === 'pj'
              ? 'bg-[color:var(--bg-surface)] text-[color:var(--text-primary)] shadow-sm'
              : 'text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]'
          }`}
        >
          Pessoa jurídica
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <InputField
              id="name"
              label="Nome *"
              placeholder="Seu nome completo"
              register={register('name', { required: 'Nome é obrigatório.' })}
              error={errors.name}
            />
          </div>
          <InputField
            id="email"
            label="E-mail *"
            type="email"
            placeholder="seu@email.com"
            register={register('email', {
              required: 'E-mail é obrigatório.',
              pattern: { value: /^\S+@\S+$/i, message: 'E-mail inválido.' },
            })}
            error={errors.email}
          />
          <InputField
            id="password"
            label="Senha *"
            type="password"
            placeholder="Mínimo 8 caracteres"
            register={register('password', {
              required: 'Senha é obrigatória.',
              minLength: { value: 8, message: 'Senha deve ter pelo menos 8 caracteres.' },
            })}
            error={errors.password}
          />
          <div className="sm:col-span-2">
            <InputField
              id="workspace_name"
              label="Nome do workspace"
              placeholder="Ex.: Agência Lume"
              register={register('workspace_name')}
            />
          </div>
        </div>

        {accountType === 'pf' ? (
          <>
            <SectionTitle>Dados pessoais</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InputField id="cpf" label="CPF" placeholder="000.000.000-00" register={register('cpf')} />
              <InputField id="phone_primary" label="Telefone principal" placeholder="(00) 00000-0000" register={register('phone_primary')} />
              <InputField id="phone_secondary" label="Telefone secundário" placeholder="(00) 00000-0000" register={register('phone_secondary')} />
            </div>

            <SectionTitle>Endereço pessoal</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <InputField id="address_zipcode" label="CEP" placeholder="00000-000" register={register('address_zipcode')} />
                {viaCepLoading ? <p className="mt-1 text-xs text-[color:var(--text-muted)]">Buscando endereço...</p> : null}
                {viaCepError ? <p className="mt-1 text-xs text-amber-600">{viaCepError}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <InputField id="address_street" label="Rua" register={register('address_street')} />
              </div>
              <InputField id="address_number" label="Número" register={register('address_number')} />
              <InputField id="address_complement" label="Complemento" placeholder="Apto, bloco, sala..." register={register('address_complement')} />
              <InputField id="address_district" label="Bairro" register={register('address_district')} />
              <InputField id="address_city" label="Cidade" register={register('address_city')} />
              <InputField id="address_state" label="UF" maxLength={2} register={register('address_state')} />
            </div>
          </>
        ) : (
          <>
            <SectionTitle>Dados da empresa</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InputField id="legal_name" label="Razão social" register={register('legal_name')} />
              <InputField id="cnpj" label="CNPJ" placeholder="00.000.000/0000-00" register={register('cnpj')} />
              <InputField id="billing_email" label="E-mail de cobrança" type="email" register={register('billing_email')} />
              <InputField id="workspace_phone_primary" label="Telefone principal" placeholder="(00) 00000-0000" register={register('workspace_phone_primary')} />
              <InputField id="workspace_phone_secondary" label="Telefone secundário" placeholder="(00) 00000-0000" register={register('workspace_phone_secondary')} />
            </div>

            <SectionTitle>Endereço da empresa</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <InputField
                  id="workspace_address_zipcode"
                  label="CEP"
                  placeholder="00000-000"
                  register={register('workspace_address_zipcode')}
                />
                {viaCepWorkspaceLoading ? <p className="mt-1 text-xs text-[color:var(--text-muted)]">Buscando endereço...</p> : null}
                {viaCepWorkspaceError ? <p className="mt-1 text-xs text-amber-600">{viaCepWorkspaceError}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <InputField id="workspace_address_street" label="Rua" register={register('workspace_address_street')} />
              </div>
              <InputField id="workspace_address_number" label="Número" register={register('workspace_address_number')} />
              <InputField id="workspace_address_complement" label="Complemento" placeholder="Sala, bloco..." register={register('workspace_address_complement')} />
              <InputField id="workspace_address_district" label="Bairro" register={register('workspace_address_district')} />
              <InputField id="workspace_address_city" label="Cidade" register={register('workspace_address_city')} />
              <InputField id="workspace_address_state" label="UF" maxLength={2} register={register('workspace_address_state')} />
            </div>
          </>
        )}

        <div className="pt-2">
          <button type="submit" className="btn btn-primary w-full py-3 text-sm">
            Criar conta
          </button>
        </div>

        <p className="text-sm text-[color:var(--text-secondary)]">
          Já tem uma conta?
          <Link to="/login" className="ml-1 font-semibold text-[color:var(--color-primary-dark)] hover:underline">
            Entrar
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
