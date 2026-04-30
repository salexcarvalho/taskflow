import { Card } from '../../../components/ui'
import { ROLE_LABELS } from '../constants/usersDisplay'

export default function PendingInvitesCard({ canInviteMembers, cancelInviteMutation, pendingInvites, pendingInvitesCount }) {
  return (
    <Card>
      <h3 className="mb-3 flex items-center justify-between text-sm font-heading font-bold text-slate-900">
        <span className="flex items-center gap-2">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-amber-500" aria-hidden="true">
            <path d="M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z" />
          </svg>
          Convites pendentes
        </span>
        {pendingInvitesCount > 0 ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">{pendingInvitesCount}</span>
        ) : null}
      </h3>
      {pendingInvites.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[color:var(--border)] px-3 py-5 text-center">
          <p className="text-xs font-semibold text-slate-400">Sem convites ativos.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {pendingInvites.map((invite) => (
            <div key={invite.id} className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">{invite.email}</p>
                <p className="text-[10px] font-medium text-slate-400">{ROLE_LABELS[invite.role] || invite.role}</p>
              </div>
              {canInviteMembers ? (
                <button
                  type="button"
                  onClick={() => cancelInviteMutation.mutate(invite.id)}
                  disabled={cancelInviteMutation.isPending}
                  className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  Cancelar
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}