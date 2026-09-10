import { useForm } from 'react-hook-form'
import { Button, Card } from '../../../components/ui'

export default function SecurityForm({ mutation, onSubmit }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
  } = useForm()

  const submit = (values) => {
    onSubmit(values, reset)
  }

  return (
    <div role="tabpanel" id="panel-security">
      <Card>
        <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">
          Alterar senha
        </h2>

        <form onSubmit={handleSubmit(submit)} className="space-y-4" autoComplete="off">
          {mutation.isSuccess ? (
            <div role="alert" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Senha alterada com sucesso.
            </div>
          ) : null}

          {mutation.error ? (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {mutation.error.response?.data?.detail || 'Não foi possível alterar a senha. Verifique a senha atual.'}
            </div>
          ) : null}

          <PasswordField
            error={errors.current_password?.message}
            id="current_password"
            label="Senha atual"
            registration={register('current_password', { required: 'Senha atual é obrigatória.' })}
          />

          <PasswordField
            error={errors.new_password?.message}
            id="new_password"
            label="Nova senha"
            registration={register('new_password', {
              required: 'Nova senha é obrigatória.',
              minLength: { value: 8, message: 'Senha deve ter pelo menos 8 caracteres.' },
            })}
          />

          <PasswordField
            error={errors.confirm_password?.message}
            id="confirm_password"
            label="Confirmar nova senha"
            registration={register('confirm_password', {
              required: 'Confirmação é obrigatória.',
              validate: (value) => value === watch('new_password') || 'As senhas não conferem.',
            })}
          />

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Alterando...' : 'Alterar senha'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

function PasswordField({ error, id, label, registration }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-700">
        {label}
      </label>
      <input id={id} type="password" className="input" {...registration} />
      {error ? (
        <p className="mt-1 text-sm text-rose-600">{error}</p>
      ) : null}
    </div>
  )
}