import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import AuthShell from '../components/auth/AuthShell'
import * as authApi from '../api/auth'

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState('')
  const [submitError, setSubmitError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { email: '' },
  })

  const onSubmit = async (values) => {
    setSubmitError('')
    try {
      await authApi.forgotPassword(values.email)
      setSentTo(values.email)
    } catch (error) {
      setSubmitError(error?.response?.data?.detail || 'Não foi possível solicitar a recuperação. Tente novamente.')
    }
  }

  return (
    <AuthShell
      eyebrow="Recuperação"
      title="Redefinir senha"
      description="Informe seu e-mail e enviaremos um link para criar uma nova senha."
      quote="Recuperar acesso é rápido. Em poucos minutos você volta para o foco."
      quoteAuthor="Segurança com agilidade"
      maxWidth="max-w-md"
    >
      {sentTo ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="text-sm font-semibold text-emerald-700">E-mail enviado</p>
            <p className="mt-1 text-sm text-emerald-700/90">
              Se <strong>{sentTo}</strong> estiver cadastrado, você receberá um link de redefinição em instantes.
            </p>
          </div>

          <Link to="/login" className="btn btn-primary btn-lg w-full">
            Voltar para o login
          </Link>
          <button type="button" onClick={() => setSentTo('')} className="btn btn-secondary btn-lg w-full">
            Tentar outro e-mail
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="recovery-email" className="block text-xs font-bold uppercase tracking-[0.14em] text-[color:var(--text-secondary)]">
              E-mail
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[color:var(--text-muted)]">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M14.243 5.757a6 6 0 10-.986 9.284 1 1 0 111.087 1.678A8 8 0 1118 10a3 3 0 01-4.8 2.401A4 4 0 1114 10a1 1 0 102 0c0-1.537-.586-3.07-1.757-4.243zM12 10a2 2 0 10-4 0 2 2 0 004 0z" clipRule="evenodd" />
                </svg>
              </span>
              <input
                id="recovery-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                placeholder="name@company.com"
                className="input pl-11"
                style={{ paddingLeft: '2.2rem' }}
                aria-invalid={Boolean(errors.email)}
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
            {errors.email ? (
              <p id="recovery-email-error" className="text-sm text-rose-600">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary btn-lg w-full disabled:opacity-70"
          >
            {isSubmitting ? 'Enviando...' : 'Enviar link de recuperação'}
          </button>

          {submitError ? <p className="text-sm text-rose-600" role="alert">{submitError}</p> : null}

          <p className="text-sm text-[color:var(--text-secondary)]">
            Lembrou a senha?
            <Link to="/login" className="ml-1 font-semibold text-[color:var(--color-primary-dark)] hover:underline">
              Entrar
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
