import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function EyeIcon({ open }) {
  return open ? (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
      <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
    </svg>
  ) : (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
      <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.064 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
    </svg>
  )
}

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter pelo menos 8 caracteres'),
})

// Credenciais de demonstração opcionais, definidas apenas via variáveis de ambiente (ver .env.example)
const DEMO_EMAIL = import.meta.env.VITE_DEMO_EMAIL
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD

export default function LoginPage() {
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const onSubmit = async (data) => {
    try {
      setError('')
      await login(data.email, data.password)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Não foi possível fazer login.')
    }
  }

  return (
    <div className="min-h-screen bg-[color:var(--bg-base)] px-4 py-6 sm:py-10">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[28px] border border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-[var(--shadow-md)] lg:grid-cols-[1.2fr_1fr]">
        <section className="hidden flex-col justify-between bg-gradient-to-br from-[color:var(--color-primary-dark)] via-[color:var(--color-primary)] to-[#79c5c0] p-10 text-white lg:flex">
          <div>
            <p className="inline-flex rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-cyan-50">
              O Arquiteto Fluido
            </p>
            <h1 className="mt-8 text-6xl font-heading font-extrabold leading-[0.95] text-balance">
              Domine seu fluxo criativo.
            </h1>
            <p className="mt-7 max-w-xl text-pretty text-2xl italic text-cyan-50/95">
              “A melhor maneira de começar é parar de falar e começar a fazer.”
            </p>
            <p className="mt-2 text-3xl font-heading font-bold text-cyan-100">- Metodologia Flow</p>
          </div>

          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-white/50">Taskflow Ecosystem v2.4</p>
            <dl className="grid grid-cols-3 gap-3">
              {[
                { label: 'Boards ativos', value: '12+' },
                { label: 'Tarefas rastreadas', value: '1.3k' },
                { label: 'Fluxos em andamento', value: '24' },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-white/25 bg-white/10 p-3 backdrop-blur-sm">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-cyan-50/80">{item.label}</dt>
                  <dd className="tabular-nums mt-1 text-xl font-heading font-bold text-white">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto flex w-full max-w-xl flex-col justify-center p-7 sm:p-10">
          <div className="mb-7">
            <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[color:var(--color-primary-dark)] font-heading text-xl font-bold text-white">
              TF
            </div>
            <h2 className="text-4xl font-heading font-bold text-slate-900">Bem-vindo de volta</h2>
            <p className="mt-2 text-lg text-slate-500">Insira suas credenciais para acessar seu workspace.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {error && (
              <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-700">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                className="input rounded-full bg-[color:var(--bg-elevated)] px-4 py-3"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                placeholder="nome@empresa.com…"
                {...register('email')}
              />
              {errors.email && <p className="mt-1 text-sm text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                  Senha
                </label>
                <Link to="/forgot-password" className="text-xs font-semibold text-[color:var(--color-primary-dark)] hover:underline">
                  Esqueceu a senha?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input rounded-full bg-[color:var(--bg-elevated)] px-4 py-3 pr-12"
                  autoComplete="current-password"
                  placeholder="Digite sua senha…"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              {errors.password && <p className="mt-1 text-sm text-rose-600">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn btn-primary w-full py-3 text-base">
              {isSubmitting ? (
                <span className="inline-flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V1a11 11 0 00-11 11h3z" />
                  </svg>
                  Entrando…
                </span>
              ) : (
                'Entrar no Workspace'
              )}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[color:var(--border)]" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">ou continue com</span>
            <div className="h-px flex-1 bg-[color:var(--border)]" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="btn btn-secondary py-3" disabled>
              Google
            </button>
            <button type="button" className="btn btn-secondary py-3" disabled>
              Apple
            </button>
          </div>

          <p className="mt-5 text-center text-sm text-slate-500">
            Não tem conta?{' '}
            <Link to="/register" className="font-semibold text-slate-900 hover:underline">
              Cadastre-se grátis
            </Link>
          </p>
          {DEMO_EMAIL && DEMO_PASSWORD && (
            <p className="mt-2 text-center text-sm text-slate-500">
              Demo: <span className="font-semibold text-slate-700">{DEMO_EMAIL}</span> / <span className="font-semibold text-slate-700">{DEMO_PASSWORD}</span>
            </p>
          )}
        </section>
      </div>
      <footer className="mt-6 border-t border-[color:var(--border)] pt-4 text-center text-xs text-slate-400">
        <span className="mr-3 cursor-pointer hover:underline">POLÍTICA DE PRIVACIDADE</span>
        <span className="mr-3">•</span>
        <span className="mr-3 cursor-pointer hover:underline">TERMOS DE SERVIÇO</span>
        <span className="mr-3">•</span>
        <span>© {new Date().getFullYear()} TASKFLOW</span>
      </footer>
    </div>
  )
}
