import { Button, Card } from '../../../components/ui'
import { ROLE_LABELS } from '../constants/usersDisplay'

export default function InvitePanel({ assignableRoles, createInviteMutation, inviteForm }) {
  return (
    <Card>
      <h3 className="mb-4 flex items-center gap-2 text-sm font-heading font-bold text-slate-900">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[color:var(--color-primary-dark)]" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" />
        </svg>
        Convidar membro
      </h3>
      <form
        className="space-y-3"
        onSubmit={inviteForm.handleSubmit((values) => createInviteMutation.mutate(values))}
      >
        <input
          className="input text-sm"
          placeholder="email@empresa.com"
          {...inviteForm.register('email', { required: true })}
        />
        <select className="input text-sm" {...inviteForm.register('role')}>
          {assignableRoles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role] || role}</option>)}
        </select>
        <Button type="submit" className="w-full" disabled={createInviteMutation.isPending}>
          {createInviteMutation.isPending ? 'Enviando...' : 'Enviar convite'}
        </Button>
      </form>
    </Card>
  )
}