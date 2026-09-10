import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import AuthShell from '../components/auth/AuthShell'
import * as authApi from '../api/auth'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [completed, setCompleted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { password: '', confirmPassword: '' } })

  const password = watch('password')

  const onSubmit = async (values) => {
    setSubmitError('')
    if (!token) {
      setSubmitError('Link de redefinição inválido ou incompleto.')
      return
    }
    try {
      await authApi.resetPassword({ token, newPassword: values.password })
      setCompleted(true)
    } catch (error) {
      setSubmitError(error?.response?.data?.detail || 'Não foi possível redefinir a senha.')
    }
  }

  return (
    <AuthShell
      eyebrow="Segurança"
      title="Criar nova senha"
      description="Defina uma senha nova para recuperar o acesso à sua conta."
      quote="Uma sessão segura começa com credenciais sob seu controle."
      quoteAuthor="TaskFlow"
      maxWidth="max-w-md"
    >
      {completed ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            Senha redefinida com sucesso. Suas sessões anteriores foram encerradas.
          </div>
          <Link to="/login" className="btn btn-primary btn-lg w-full">Entrar</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div>
            <label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold">Nova senha</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              className="input"
              {...register('password', {
                required: 'Nova senha é obrigatória.',
                minLength: { value: 8, message: 'Use pelo menos 8 caracteres.' },
              })}
            />
            {errors.password ? <p className="mt-1 text-sm text-rose-600">{errors.password.message}</p> : null}
          </div>

          <div>
            <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-semibold">Confirmar senha</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              className="input"
              {...register('confirmPassword', {
                required: 'Confirme a nova senha.',
                validate: (value) => value === password || 'As senhas não coincidem.',
              })}
            />
            {errors.confirmPassword ? <p className="mt-1 text-sm text-rose-600">{errors.confirmPassword.message}</p> : null}
          </div>

          {submitError ? <p className="text-sm text-rose-600" role="alert">{submitError}</p> : null}

          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-lg w-full disabled:opacity-70">
            {isSubmitting ? 'Salvando...' : 'Redefinir senha'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
