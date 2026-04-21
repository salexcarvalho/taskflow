import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'

function useViaCEP(cepValue, onChange) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!cepValue || cepValue.replace(/\D/g, '').length < 8) {
      return
    }

    const fetchAddress = async () => {
      setLoading(true)
      setError(null)
      try {
        const cleanCep = cepValue.replace(/\D/g, '')
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
        const data = await response.json()

        if (data.erro) {
          setError('CEP não encontrado')
          return
        }

        onChange({
          address_street: data.logradouro || '',
          address_district: data.bairro || '',
          address_city: data.localidade || '',
          address_state: data.uf || '',
        })
      } catch (err) {
        setError('Erro ao buscar endereço')
      } finally {
        setLoading(false)
      }
    }

    fetchAddress()
  }, [cepValue, onChange])

  return { loading, error }
}

const inputStyle = {
  base: { background: '#d9e5e4', color: '#2a3434', border: 'none' },
  focus: '#ffffff',
  blur: '#d9e5e4'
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
      name: '', email: '', password: '', cpf: '', phone_primary: '', phone_secondary: '',
      address_zipcode: '', address_street: '', address_number: '', address_complement: '',
      address_district: '', address_city: '', address_state: '', workspace_name: '',
      legal_name: '', cnpj: '', billing_email: '', workspace_phone_primary: '', workspace_phone_secondary: '',
      workspace_address_zipcode: '', workspace_address_street: '', workspace_address_number: '', 
      workspace_address_complement: '', workspace_address_district: '', workspace_address_city: '', 
      workspace_address_state: '',
    },
  })

  const addressZipcode = watch('address_zipcode')
  const workspaceAddressZipcode = watch('workspace_address_zipcode')

  const { error: viaCepError } = useViaCEP(addressZipcode, (data) => {
    Object.entries(data).forEach(([key, value]) => setValue(key, value))
  })

  const { error: viaCepWorkspaceError } = useViaCEP(workspaceAddressZipcode, (data) => {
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

  const InputField = ({ id, label, type = 'text', placeholder, register: reg, error: err, maxLength }) => (
    <div>
      <label htmlFor={id} className="block text-xs font-bold uppercase tracking-widest ml-1 mb-1.5" style={{ color: '#566161' }}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        maxLength={maxLength}
        className="w-full pl-3 pr-3 py-2.5 rounded-lg outline-none transition-all text-sm"
        style={inputStyle.base}
        onFocus={e => e.currentTarget.style.background = inputStyle.focus}
        onBlur={e => e.currentTarget.style.background = inputStyle.blur}
        placeholder={placeholder}
        {...reg}
      />
      {err && <p className="mt-1 text-xs text-rose-600">{err.message}</p>}
    </div>
  )

  return (
    <div className="flex min-h-screen overflow-hidden" style={{ background: '#f6faf9', color: '#2a3434' }}>
      <main className="flex w-full h-screen">
        {/* ── Left column ── */}
        <section className="hidden md:flex md:w-1/2 lg:w-3/5 relative overflow-hidden items-center justify-center p-12 lg:p-24" style={{ background: '#1b6969' }}>
          <div className="absolute inset-0 z-0 bg-gradient-to-br from-[#1b6969] via-[#1b6969cc] to-[#a8efee] opacity-90" />

          <svg className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-full opacity-20 pointer-events-none" viewBox="0 0 900 400" fill="none" aria-hidden="true">
            <path d="M-40 200C120 140 260 320 400 255C545 188 660 80 940 200" stroke="white" strokeWidth="2.5" />
            <path d="M-40 232C122 170 270 348 410 282C562 212 678 102 940 230" stroke="white" strokeWidth="2.5" />
            <path d="M-40 264C125 200 282 374 422 310C580 240 698 124 940 260" stroke="white" strokeWidth="2.5" />
          </svg>

          <div className="relative z-10 max-w-xl">
            <span className="inline-block px-4 py-1 rounded-full border text-xs font-semibold uppercase tracking-widest mb-6" style={{ background: 'rgba(168,239,238,0.15)', borderColor: 'rgba(168,239,238,0.3)', color: '#e0fffe' }}>
              O Arquiteto Fluido
            </span>
            <h1 className="font-heading text-5xl lg:text-7xl font-extrabold leading-tight tracking-tight mb-8" style={{ color: '#e0fffe' }}>
              Comece sua<br />
              <span style={{ color: '#a8efee' }}>jornada agora.</span>
            </h1>
            <p className="text-xl leading-relaxed max-w-md italic" style={{ color: 'rgba(224,255,254,0.8)' }}>
              "O início é sempre hoje. O passado é memória, o futuro é possibilidade. Só temos o agora."
              <span className="block mt-4 not-italic font-semibold" style={{ color: '#a8efee' }}>— Metodologia Flow</span>
            </p>
          </div>

          <div className="absolute bottom-12 left-12 flex items-center gap-4 text-xs tracking-widest uppercase" style={{ color: 'rgba(224,255,254,0.4)' }}>
            <span className="w-12 h-px" style={{ background: 'rgba(224,255,254,0.2)' }} />
            TaskFlow Ecosystem v2.4
          </div>
        </section>

        {/* ── Right column ── */}
        <section className="w-full md:w-1/2 lg:w-2/5 relative flex flex-col justify-start pt-4 md:pt-6 pb-24 items-center px-6 md:px-10 lg:px-16 overflow-y-auto" style={{ background: '#f6faf9' }}>
          <div className="w-full max-w-lg space-y-4 pt-[50px]">
            {/* brand */}
            <div className="flex flex-col items-center md:items-start mb-2">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}>
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.18" />
                    <path d="M8 12c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M12 8v1M12 15v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="font-heading text-lg font-extrabold tracking-tight" style={{ color: '#1b6969' }}>TaskFlow</span>
              </div>
              <h2 className="font-heading text-xl font-extrabold tracking-tight text-center md:text-left" style={{ color: '#2a3434' }}>Crie sua conta</h2>
              <p className="mt-0.5 text-xs text-center md:text-left" style={{ color: '#566161' }}>Escolha seu tipo de conta e comece a usar.</p>
            </div>

            {error && (
              <div role="alert" className="rounded-lg p-3 text-xs" style={{ background: '#fff1f2', border: '1px solid #fecdd3', color: '#be123c' }}>
                {error}
              </div>
            )}

            {/* ── Type selector ── */}
            <div className="flex gap-2.5 mb-4">
              <button
                type="button"
                onClick={() => setAccountType('pf')}
                className="flex-1 py-2.5 px-3 rounded-lg font-bold text-xs transition-all border-2 flex flex-col items-center"
                style={accountType === 'pf'
                  ? { background: '#1b6969', color: '#e0fffe', borderColor: '#1b6969', boxShadow: '0 2px 8px rgba(27,105,105,0.25)' }
                  : { background: '#ffffff', color: '#2a3434', borderColor: '#d9e5e4', opacity: 0.7 }}
              >
                <span className="text-base">👤</span>
                <span className="text-xs leading-tight">PF</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType('pj')}
                className="flex-1 py-2.5 px-3 rounded-lg font-bold text-xs transition-all border-2 flex flex-col items-center"
                style={accountType === 'pj'
                  ? { background: '#1b6969', color: '#e0fffe', borderColor: '#1b6969', boxShadow: '0 2px 8px rgba(27,105,105,0.25)' }
                  : { background: '#ffffff', color: '#2a3434', borderColor: '#d9e5e4', opacity: 0.7 }}
              >
                <span className="text-base">🏢</span>
                <span className="text-xs leading-tight">PJ</span>
              </button>
            </div>

            {/* ── Form ── */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" autoComplete="off">
              {/* Basic account info */}
              <div className="space-y-2.5">
                <InputField id="name" label="Nome *" placeholder="Seu nome completo" register={register('name', { required: 'Nome é obrigatório.' })} error={errors.name} />
                <InputField id="email" label="Email *" type="email" placeholder="seu@email.com" register={register('email', { required: 'Email é obrigatório.', pattern: { value: /^\S+@\S+$/i, message: 'Email inválido.' } })} error={errors.email} />
                <InputField id="password" label="Senha *" type="password" placeholder="Mínimo 8 caracteres" register={register('password', { required: 'Senha é obrigatória.', minLength: { value: 8, message: 'Senha deve ter pelo menos 8 caracteres.' } })} error={errors.password} />
                <InputField id="workspace_name" label="Workspace" placeholder="Ex.: Minha Empresa" register={register('workspace_name')} />
              </div>

              {/* PF only */}
              {accountType === 'pf' && (
                <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: '#d9e5e4' }}>
                  <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: '#2a3434' }}>Dados pessoais</h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <InputField id="cpf" label="CPF" placeholder="000.000.000-00" register={register('cpf')} />
                    <InputField id="phone_primary" label="Telefone" placeholder="(00) 00000-0000" register={register('phone_primary')} />
                  </div>

                  {/* Address PF */}
                  <div>
                    <label htmlFor="address_zipcode" className="block text-xs font-bold uppercase tracking-widest ml-1 mb-1.5" style={{ color: '#566161' }}>CEP</label>
                    <input id="address_zipcode" className="w-full pl-3 pr-3 py-2.5 rounded-lg outline-none transition-all text-sm" style={inputStyle.base} onFocus={e => e.currentTarget.style.background = inputStyle.focus} onBlur={e => e.currentTarget.style.background = inputStyle.blur} placeholder="00000-000" {...register('address_zipcode')} />
                    {viaCepError && <p className="mt-1 text-xs text-amber-600">{viaCepError}</p>}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[2fr_1fr]">
                    <InputField id="address_street" label="Rua" register={register('address_street')} />
                    <InputField id="address_number" label="Número" register={register('address_number')} />
                  </div>

                  <InputField id="address_complement" label="Complemento" placeholder="Apt. 101, Sala B, etc." register={register('address_complement')} />

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <InputField id="address_district" label="Bairro" register={register('address_district')} />
                    <InputField id="address_city" label="Cidade" register={register('address_city')} />
                    <InputField id="address_state" label="UF" maxLength={2} register={register('address_state')} />
                  </div>
                </div>
              )}

              {/* PJ only */}
              {accountType === 'pj' && (
                <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: '#d9e5e4' }}>
                  <h3 className="text-xs font-bold uppercase tracking-widest" style={{ color: '#2a3434' }}>Dados da empresa</h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <InputField id="legal_name" label="Razão Social" register={register('legal_name')} />
                    <InputField id="cnpj" label="CNPJ" placeholder="00.000.000/0000-00" register={register('cnpj')} />
                  </div>

                  <InputField id="billing_email" label="Email Cobrança" type="email" register={register('billing_email')} />

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <InputField id="workspace_phone_primary" label="Telefone" placeholder="(00) 00000-0000" register={register('workspace_phone_primary')} />
                  </div>

                  {/* Address PJ */}
                  <div>
                    <label htmlFor="workspace_address_zipcode" className="block text-xs font-bold uppercase tracking-widest ml-1 mb-1.5" style={{ color: '#566161' }}>CEP</label>
                    <input id="workspace_address_zipcode" className="w-full pl-3 pr-3 py-2.5 rounded-lg outline-none transition-all text-sm" style={inputStyle.base} onFocus={e => e.currentTarget.style.background = inputStyle.focus} onBlur={e => e.currentTarget.style.background = inputStyle.blur} placeholder="00000-000" {...register('workspace_address_zipcode')} />
                    {viaCepWorkspaceError && <p className="mt-1 text-xs text-amber-600">{viaCepWorkspaceError}</p>}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[2fr_1fr]">
                    <InputField id="workspace_address_street" label="Rua" register={register('workspace_address_street')} />
                    <InputField id="workspace_address_number" label="Número" register={register('workspace_address_number')} />
                  </div>

                  <InputField id="workspace_address_complement" label="Complemento" placeholder="Sala 301, etc." register={register('workspace_address_complement')} />

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <InputField id="workspace_address_district" label="Bairro" register={register('workspace_address_district')} />
                    <InputField id="workspace_address_city" label="Cidade" register={register('workspace_address_city')} />
                    <InputField id="workspace_address_state" label="UF" maxLength={2} register={register('workspace_address_state')} />
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button type="submit" className="w-full py-3 font-bold rounded-lg flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98] text-sm" style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 4px 16px rgba(27,105,105,0.3)' }}>
                  <span>Criar conta</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M10.293 15.707a1 1 0 010-1.414L12.586 12H4a1 1 0 110-2h8.586l-2.293-2.293a1 1 0 111.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>

              <p className="text-center md:text-left text-xs" style={{ color: '#566161' }}>
                Já tem uma conta?{' '}
                <Link to="/login" className="font-bold hover:underline underline-offset-2" style={{ color: '#1b6969' }}>
                  Entrar
                </Link>
              </p>
            </form>
          </div>
        </section>
      </main>

      {/* ── footer ── */}
      <footer className="absolute bottom-4 right-6 text-xs md:bottom-6 md:right-8" style={{ color: 'rgba(86,97,97,0.5)' }}>
        <Link to="/privacy" className="hover:underline mr-3" style={{ color: 'inherit' }}>Privacidade</Link>
        <Link to="/terms" className="hover:underline" style={{ color: 'inherit' }}>Termos</Link>
      </footer>
    </div>
  )
}
