import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: '' },
  })

  const onSubmit = async (values) => {
    setSentTo(values.email)
  }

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
              Retome o<br />
              <span style={{ color: '#a8efee' }}>controle.</span>
            </h1>
            <p className="text-xl leading-relaxed max-w-md italic" style={{ color: 'rgba(224,255,254,0.8)' }}>
              "Cada recomeço carrega a força de quem nunca desistiu."
              <span className="block mt-4 not-italic font-semibold" style={{ color: '#a8efee' }}>— Metodologia Flow</span>
            </p>
          </div>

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
              <h2 className="font-heading text-3xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>Esqueceu sua senha?</h2>
              <p className="mt-2" style={{ color: '#566161' }}>Informe seu e-mail e enviaremos um link de recuperação.</p>
            </div>

            {sentTo ? (
              /* ── Success state ── */
              <div className="space-y-6">
                <div className="rounded-xl p-5 flex gap-4 items-start" style={{ background: '#d9e5e4' }}>
                  <div className="mt-0.5 flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center" style={{ background: '#1b6969', color: '#e0fffe' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-semibold mb-1" style={{ color: '#2a3434' }}>E-mail enviado</p>
                    <p className="text-sm leading-relaxed" style={{ color: '#566161' }}>
                      Se o endereço <strong style={{ color: '#2a3434' }}>{sentTo}</strong> estiver cadastrado, você receberá um link de redefinição em instantes. Verifique também a caixa de spam.
                    </p>
                  </div>
                </div>

                <Link
                  to="/login"
                  className="w-full py-4 font-bold rounded-full flex items-center justify-center gap-2 transition-all hover:opacity-90 active:scale-[0.98]"
                  style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 8px 24px rgba(27,105,105,0.35)' }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M9.707 14.707a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 1.414L7.414 9H15a1 1 0 110 2H7.414l2.293 2.293a1 1 0 010 1.414z" clipRule="evenodd" />
                  </svg>
                  Voltar para o login
                </Link>
              </div>
            ) : (
              /* ── Form state ── */
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
                <div className="space-y-2">
                  <label htmlFor="recovery-email" className="block text-xs font-bold uppercase tracking-widest ml-1" style={{ color: '#566161' }}>
                    E-MAIL
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none" style={{ color: '#566161' }}>
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M14.243 5.757a6 6 0 10-.986 9.284 1 1 0 111.087 1.678A8 8 0 1118 10a3 3 0 01-4.8 2.401A4 4 0 1114 10a1 1 0 102 0c0-1.537-.586-3.07-1.757-4.243zM12 10a2 2 0 10-4 0 2 2 0 004 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <input
                      id="recovery-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      spellCheck={false}
                      placeholder="name@company.com"
                      className="w-full pl-12 pr-4 py-4 rounded-xl outline-none transition-all"
                      style={{ background: '#d9e5e4', color: '#2a3434', border: 'none' }}
                      onFocus={e => e.currentTarget.style.background = '#ffffff'}
                      onBlur={e => e.currentTarget.style.background = '#d9e5e4'}
                      aria-invalid={!!errors.email}
                      aria-describedby={errors.email ? 'recovery-email-error' : undefined}
                      {...register('email', {
                        required: 'E-mail é obrigatório.',
                        pattern: {
                          value: /^\S+@\S+$/i,
                          message: 'E-mail inválido.',
                        },
                      })}
                    />
                  </div>
                  {errors.email && (
                    <p id="recovery-email-error" className="mt-1 text-sm text-rose-600">{errors.email.message}</p>
                  )}
                </div>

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
                      Enviando...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2">
                      Enviar link de recuperação
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M10.293 15.707a1 1 0 010-1.414L12.586 12H4a1 1 0 110-2h8.586l-2.293-2.293a1 1 0 111.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                      </svg>
                    </span>
                  )}
                </button>

                <p className="text-center md:text-left" style={{ color: '#566161' }}>
                  Lembrou a senha?{' '}
                  <Link to="/login" className="font-bold hover:underline underline-offset-4 ml-1" style={{ color: '#1b6969' }}>
                    Entrar
                  </Link>
                </p>
              </form>
            )}

          </div>
        </section>

      </main>

      {/* ── footer ── */}
      <footer className="absolute bottom-8 right-8 text-xs" style={{ color: 'rgba(86,97,97,0.6)' }}>
        <Link to="/privacy" className="hover:underline mr-4" style={{ color: 'inherit' }}>Privacidade</Link>
        <Link to="/terms" className="hover:underline" style={{ color: 'inherit' }}>Termos</Link>
      </footer>
    </div>
  )
}
