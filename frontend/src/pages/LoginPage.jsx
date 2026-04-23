import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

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
})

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
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (data) => {
    try {
      setError('')
      await login(data.email, data.password)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || 'Não foi possível fazer login.')
    }
  }

  return (
    <div className="flex min-h-screen overflow-hidden" style={{ background: '#f6faf9', color: '#2a3434' }}>
      <main className="flex w-full h-screen">

        {/* ── Left column ── */}
        <section className="hidden md:flex md:w-1/2 lg:w-3/5 relative overflow-hidden items-center justify-center p-12 lg:p-24" style={{ background: '#1b6969' }}>
          {/* gradient overlay */}
          <div className="absolute inset-0 z-0 bg-gradient-to-br from-[#1b6969] via-[#1b6969cc] to-[#a8efee] opacity-90" />

          {/* wave lines */}
          <svg className="absolute inset-x-0 top-1/2 -translate-y-1/2 w-full opacity-20 pointer-events-none" viewBox="0 0 900 400" fill="none" aria-hidden="true">
            <path d="M-40 200C120 140 260 320 400 255C545 188 660 80 940 200" stroke="white" strokeWidth="2.5" />
            <path d="M-40 232C122 170 270 348 410 282C562 212 678 102 940 230" stroke="white" strokeWidth="2.5" />
            <path d="M-40 264C125 200 282 374 422 310C580 240 698 124 940 260" stroke="white" strokeWidth="2.5" />
          </svg>

          {/* content */}
          <div className="relative z-10 max-w-xl">
            <span className="inline-block px-4 py-1 rounded-full border text-xs font-semibold uppercase tracking-widest mb-6" style={{ background: 'rgba(168,239,238,0.15)', borderColor: 'rgba(168,239,238,0.3)', color: '#e0fffe' }}>
              O Arquiteto Fluido
            </span>
            <h1 className="font-heading text-5xl lg:text-7xl font-extrabold leading-tight tracking-tight mb-8" style={{ color: '#e0fffe' }}>
              Domine seu<br />
              <span style={{ color: '#a8efee' }}>fluxo criativo.</span>
            </h1>
            <p className="text-xl leading-relaxed max-w-md italic" style={{ color: 'rgba(224,255,254,0.8)' }}>
              "A melhor maneira de começar é parar de falar e começar a fazer."
              <span className="block mt-4 not-italic font-semibold" style={{ color: '#a8efee' }}>— Metodologia Flow</span>
            </p>
          </div>

          {/* bottom label */}
          <div className="absolute bottom-12 left-12 flex items-center gap-4 text-xs tracking-widest uppercase" style={{ color: 'rgba(224,255,254,0.4)' }}>
            <span className="w-12 h-px" style={{ background: 'rgba(224,255,254,0.2)' }} />
            TaskFlow Ecosystem v2.4
          </div>
        </section>

        {/* ── Right column ── */}
        <section className="w-full md:w-1/2 lg:w-2/5 relative flex flex-col justify-center items-center px-8 md:px-16 lg:px-24" style={{ background: '#f6faf9' }}>
          <div className="w-full max-w-md space-y-10">

            {/* brand */}
            <div className="flex flex-col items-center md:items-start">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}>
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.18" />
                    <path d="M8 12c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M12 8v1M12 15v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="font-heading text-2xl font-extrabold tracking-tight" style={{ color: '#1b6969' }}>TaskFlow</span>
              </div>
              <h2 className="font-heading text-3xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>Bem-vindo de volta</h2>
              <p className="mt-2" style={{ color: '#566161' }}>Insira suas credenciais para acessar seu espaço de trabalho.</p>
            </div>

            {/* form */}
            <form className="space-y-6" onSubmit={handleSubmit(onSubmit)} noValidate>
              {error && (
                <div role="alert" aria-live="polite" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {error}
                </div>
              )}

              {/* email */}
              <div className="space-y-2">
                <label htmlFor="login-email" className="block text-xs font-bold uppercase tracking-widest ml-1" style={{ color: '#566161' }}>
                  E-MAIL
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none transition-colors" style={{ color: '#566161' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M14.243 5.757a6 6 0 10-.986 9.284 1 1 0 111.087 1.678A8 8 0 1118 10a3 3 0 01-4.8 2.401A4 4 0 1114 10a1 1 0 102 0c0-1.537-.586-3.07-1.757-4.243zM12 10a2 2 0 10-4 0 2 2 0 004 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    spellCheck={false}
                    placeholder="name@company.com"
                    className="w-full pl-12 pr-4 py-4 rounded-xl outline-none transition-all"
                    style={{ background: '#d9e5e4', color: '#2a3434', border: 'none' }}
                    onFocus={e => e.currentTarget.style.background = '#ffffff'}
                    onBlur={e => e.currentTarget.style.background = '#d9e5e4'}
                    {...register('email')}
                  />
                </div>
                {errors.email && <p className="mt-1 text-sm text-rose-600">{errors.email.message}</p>}
              </div>

              {/* password */}
              <div className="space-y-2">
                <div className="flex justify-between items-center px-1">
                  <label htmlFor="login-password" className="text-xs font-bold uppercase tracking-widest" style={{ color: '#566161' }}>
                    SENHA
                  </label>
                  <Link to="/forgot-password" className="text-xs font-bold transition-colors hover:opacity-70" style={{ color: '#1b6969' }}>
                    Esqueceu a senha?
                  </Link>
                </div>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none transition-colors" style={{ color: '#566161' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M5 8V7a5 5 0 1110 0v1a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2zm8-1a3 3 0 10-6 0v1h6V7z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="w-full pl-12 pr-12 py-4 rounded-xl outline-none transition-all"
                    style={{ background: '#d9e5e4', color: '#2a3434', border: 'none' }}
                    onFocus={e => e.currentTarget.style.background = '#ffffff'}
                    onBlur={e => e.currentTarget.style.background = '#d9e5e4'}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-4 flex items-center transition-colors hover:opacity-70"
                    style={{ color: '#566161' }}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-sm text-rose-600">{errors.password.message}</p>}
              </div>

              {/* submit */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 font-bold rounded-full flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 8px 24px rgba(27,105,105,0.35)' }}
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V1a11 11 0 00-11 11h3z" />
                    </svg>
                    Entrando...
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    Entrar no Workspace
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M10.293 15.707a1 1 0 010-1.414L12.586 12H4a1 1 0 110-2h8.586l-2.293-2.293a1 1 0 111.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                )}
              </button>
            </form>

            {/* footer cta */}
            <div className="pt-2 text-center md:text-left">
              <p style={{ color: '#566161' }}>
                Não tem uma conta?{' '}
                <Link to="/register" className="font-bold hover:underline underline-offset-4 ml-1" style={{ color: '#1b6969' }}>
                  Cadastre-se grátis
                </Link>
              </p>
              <p className="mt-2 text-sm" style={{ color: 'rgba(86,97,97,0.7)' }}>
                Demo: <span className="font-semibold" style={{ color: '#2a3434' }}>salexcarvalho@gmail.com</span>{' '}
                /{' '}
                <span className="font-semibold" style={{ color: '#2a3434' }}>admin123</span>
              </p>
            </div>
          </div>

          {/* footer meta */}
          <footer className="absolute bottom-8 flex gap-6 items-center">
            <Link to="/privacy" className="text-[10px] uppercase tracking-widest transition-colors hover:opacity-70" style={{ color: '#566161' }}>
              Política de Privacidade
            </Link>
            <span className="w-1 h-1 rounded-full" style={{ background: '#a9b4b3' }} />
            <Link to="/terms" className="text-[10px] uppercase tracking-widest transition-colors hover:opacity-70" style={{ color: '#566161' }}>
              Termos de Serviço
            </Link>
            <span className="w-1 h-1 rounded-full" style={{ background: '#a9b4b3' }} />
            <span className="text-[10px] uppercase tracking-widest" style={{ color: 'rgba(86,97,97,0.5)' }}>
              © {new Date().getFullYear()} TaskFlow
            </span>
          </footer>
        </section>

      </main>
    </div>
  )
}
