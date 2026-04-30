import { Button, Card } from '../../../components/ui'
import { ROLE_LABELS } from '../constants/usersDisplay'

export default function InvitePanel({ assignableRoles, createInviteMutation, inviteForm }) {
  const { formState: { errors } } = inviteForm

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-[color:var(--border)] px-4 py-4">
        <h3 className="flex items-center gap-2 text-sm font-heading font-bold text-slate-900">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[color:var(--color-primary-dark)]" aria-hidden="true">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" />
          </svg>
          Convidar membro
        </h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Defina o acesso inicial do novo usuário. O papel pode ser ajustado depois na ficha completa.
        </p>
      </div>
      <form
        className="space-y-4 p-4"
        onSubmit={inviteForm.handleSubmit((values) => createInviteMutation.mutate(values))}
        autoComplete="off"
      >
        <Field label="E-mail corporativo" htmlFor="invite-email" hint="Use o endereço que receberá o convite para entrar no workspace.">
          <input
            id="invite-email"
            type="email"
            autoComplete="email"
            className="input text-sm"
            placeholder="email@empresa.com"
            {...inviteForm.register('email', { required: 'Informe um e-mail para continuar.' })}
          />
        </Field>
        {errors.email ? <p className="-mt-2 text-xs font-medium text-rose-600">{errors.email.message}</p> : null}

        <Field label="Papel inicial" htmlFor="invite-role" hint="Esse papel define o acesso inicial do usuário até a primeira edição.">
          <select id="invite-role" className="input text-sm" {...inviteForm.register('role')}>
            {assignableRoles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role] || role}</option>)}
          </select>
        </Field>

        <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-3 text-xs leading-5 text-slate-500">
          Convites pendentes podem ser cancelados no card abaixo. Assim que o usuário entrar, todos os dados ficam disponíveis para consulta e edição.
        </div>

        <Button type="submit" className="h-11 w-full" disabled={createInviteMutation.isPending}>
          {createInviteMutation.isPending ? 'Enviando...' : 'Enviar convite'}
        </Button>
      </form>
    </Card>
  )
}

function Field({ label, htmlFor, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
      {children}
      <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>
    </div>
  )
}