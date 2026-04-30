import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AuthShell from '../components/auth/AuthShell'

function EyeIcon({ open }) {
  return open ? (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
      <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
      <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.064 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
    </svg>
  )
}

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
  otpCode: z.string().optional(),
})

export default function LoginPage() {
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [requires2fa, setRequires2fa] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', otpCode: '' },
  })

  const onSubmit = async (data) => {
    try {
      setError('')
      const result = await login(data.email, data.password, data.otpCode)
      if (result?.requires_2fa) {
        setRequires2fa(true)
        setError('')
        return
      }
      if (result?.user?.bootstrap?.should_complete_onboarding) {
        navigate('/onboarding/plans?new=1&source=bootstrap')
        return
      }
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || 'Não foi possível fazer login.')
    }
  }

  return (
    <AuthShell
      eyebrow="Acesse sua conta"
      title="Bem-vindo de volta"
      titleClassName="text-slate-700"
      description="Entre no seu workspace e continue de onde parou — sem perder contexto."
      quote="Menos troca de contexto, mais entregas. Entre e continue de onde parou."
      quoteAuthor="Produtividade orientada por foco"
      maxWidth="max-w-md"
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        {error ? (
          <div role="alert" aria-live="polite" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--text-secondary)]">
            E-mail
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[color:var(--text-muted)]">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M14.243 5.757a6 6 0 10-.986 9.284 1 1 0 111.087 1.678A8 8 0 1118 10a3 3 0 01-4.8 2.401A4 4 0 1114 10a1 1 0 102 0c0-1.537-.586-3.07-1.757-4.243zM12 10a2 2 0 10-4 0 2 2 0 004 0z" clipRule="evenodd" />
              </svg>
            </span>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder="name@company.com"
              className="input pl-11"
              style={{ paddingLeft: '2.2rem' }}
              {...register('email')}
            />
          </div>
          {errors.email ? <p className="text-sm text-rose-600">{errors.email.message}</p> : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--text-secondary)]">
              Senha
            </label>
            <Link to="/forgot-password" className="text-xs font-semibold text-[color:var(--color-primary-dark)] hover:underline">
              Esqueceu a senha?
            </Link>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[color:var(--text-muted)]">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M5 8V7a5 5 0 1110 0v1a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2zm8-1a3 3 0 10-6 0v1h6V7z" clipRule="evenodd" />
              </svg>
            </span>
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className="input pl-11 pr-11"
              style={{ paddingLeft: '2.2rem' }}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-3 flex items-center text-[color:var(--text-muted)] transition hover:text-[color:var(--text-primary)]"
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
          {errors.password ? <p className="text-sm text-rose-600">{errors.password.message}</p> : null}
        </div>

        {requires2fa ? (
          <div className="space-y-1.5">
            <label htmlFor="login-otp" className="block text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--text-secondary)]">
              Código 2FA
            </label>
            <input
              id="login-otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              className="input"
              style={{ paddingLeft: '2.2rem' }}
              {...register('otpCode')}
            />
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn-primary btn-lg w-full disabled:opacity-70"
        >
          {isSubmitting ? 'Entrando...' : 'Entrar no workspace'}
        </button>
      </form>

      <div className="mt-5 space-y-2 text-sm">
        <p className="text-[color:var(--text-secondary)]">
          Não tem uma conta?
          <Link to="/register" className="ml-1 font-semibold text-[color:var(--color-primary-dark)] hover:underline">
            Cadastre-se grátis
          </Link>
        </p>
        <p className="text-xs text-[color:var(--text-muted)]">
          Em ambientes com bootstrap habilitado, as credenciais iniciais do admin seed são definidas no env da API.
        </p>
      </div>
    </AuthShell>
  )
}
