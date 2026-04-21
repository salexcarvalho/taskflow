import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Button, Card } from '../components/ui'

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
    <div className="min-h-screen bg-[color:var(--bg-base)] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <Card>
          <div className="mb-6">
            <h1 className="text-2xl font-heading font-bold text-slate-900">Esqueceu sua senha?</h1>
            <p className="mt-2 text-sm text-slate-500">
              Informe seu e-mail para receber as instrucoes de recuperacao de acesso.
            </p>
          </div>

          {sentTo ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                Se o e-mail <strong>{sentTo}</strong> estiver cadastrado, voce recebera um link de redefinicao em instantes.
              </div>
              <Link to="/login" className="inline-flex text-sm font-semibold text-[color:var(--color-primary-dark)] hover:underline">
                Voltar para login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="recovery-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  E-mail
                </label>
                <input
                  id="recovery-email"
                  type="email"
                  className="input"
                  autoComplete="email"
                  placeholder="nome@empresa.com"
                  {...register('email', {
                    required: 'E-mail e obrigatorio.',
                    pattern: {
                      value: /^\S+@\S+$/i,
                      message: 'E-mail invalido.',
                    },
                  })}
                />
                {errors.email ? <p className="mt-1 text-sm text-rose-600">{errors.email.message}</p> : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                Enviar link de recuperacao
              </Button>

              <p className="text-center text-sm text-slate-500">
                Lembrou a senha?{' '}
                <Link to="/login" className="font-semibold text-slate-900 hover:underline">
                  Entrar
                </Link>
              </p>
            </form>
          )}
        </Card>
      </div>
    </div>
  )
}
