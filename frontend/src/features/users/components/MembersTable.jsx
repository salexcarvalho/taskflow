import { Avatar } from '../../../components/ui'
import { ROLE_COLORS, ROLE_LABELS, STATUS_CONFIG } from '../constants/usersDisplay'
import { formatDateTime, formatJoinedAt, getDisplayRole, getMemberName } from '../utils/usersDisplay'

export default function MembersTable({ canManageMembers, filteredMembers, isLoading, onEditMember, onRemoveMember, totalMembers, updateMemberMutation }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[color:var(--border)]">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[color:var(--border)] bg-[color:var(--bg-elevated)]">
            <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Usuário</th>
            <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Função</th>
            <th className="hidden px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 lg:table-cell">Conta</th>
            <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Membro</th>
            <th className="hidden px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 sm:table-cell">Entrou em</th>
            <th className="hidden px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 xl:table-cell">Atualizado</th>
            <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[color:var(--border)]">
          {isLoading ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[color:var(--color-primary-dark)]" />
              </td>
            </tr>
          ) : filteredMembers.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-12 text-center">
                <p className="text-sm font-semibold text-slate-500">Nenhum membro encontrado</p>
                <p className="mt-0.5 text-xs text-slate-400">Ajuste os filtros ou adicione o primeiro membro pelo painel ao lado.</p>
              </td>
            </tr>
          ) : (
            filteredMembers.map((member) => (
              <MemberRow
                key={member.id}
                canManageMembers={canManageMembers}
                member={member}
                onEditMember={onEditMember}
                onRemoveMember={onRemoveMember}
                updateMemberMutation={updateMemberMutation}
              />
            ))
          )}
        </tbody>
      </table>

      {filteredMembers.length > 0 ? (
        <div className="border-t border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-2 text-xs text-slate-400">
          Mostrando {filteredMembers.length} de {totalMembers} membros
        </div>
      ) : null}
    </div>
  )
}

function MemberRow({ canManageMembers, member, onEditMember, onRemoveMember, updateMemberMutation }) {
  const name = getMemberName(member)
  const status = STATUS_CONFIG[member.status] || STATUS_CONFIG.inactive
  const displayRole = getDisplayRole(member.role)
  const accountStatus = member.user_is_active ? 'Ativa' : 'Inativa'

  return (
    <tr className="group bg-[color:var(--bg-surface)] transition-colors hover:bg-[color:var(--bg-soft)]">
      <td className="px-4 py-3.5">
        <div className="flex items-center gap-3">
          <Avatar name={name} src={member.avatar_url} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-400">{member.user_email}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3.5">
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ROLE_COLORS[displayRole] || 'bg-slate-100 text-slate-600'}`}>
          {ROLE_LABELS[displayRole] || displayRole}
        </span>
      </td>
      <td className="hidden px-4 py-3.5 lg:table-cell">
        <div className="space-y-1 text-xs text-slate-500">
          <p><span className="font-semibold text-slate-700">Conta:</span> {accountStatus}</p>
          <p><span className="font-semibold text-slate-700">2FA:</span> {member.two_factor_enabled ? 'Ativo' : 'Desligado'}</p>
        </div>
      </td>
      <td className="px-4 py-3.5">
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${status.text}`}>
          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
          {status.label}
        </span>
      </td>
      <td className="hidden px-4 py-3.5 text-xs text-slate-400 sm:table-cell">{formatJoinedAt(member.joined_at)}</td>
      <td className="hidden px-4 py-3.5 text-xs text-slate-400 xl:table-cell">{formatDateTime(member.user_updated_at)}</td>
      <td className="px-4 py-3.5">
        <div className="flex items-center justify-end gap-1 opacity-85 transition-opacity group-hover:opacity-100">
          {canManageMembers ? (
            <>
              <button
                type="button"
                onClick={() => onEditMember(member)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-[color:var(--bg-elevated)] hover:text-slate-700"
                aria-label="Ver e editar usuário"
                title="Ver e editar"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
              </button>
              <button
                type="button"
                onClick={() => onRemoveMember(member, name)}
                disabled={updateMemberMutation.isPending}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                aria-label="Remover membro"
                title="Remover"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
              </button>
            </>
          ) : null}
        </div>
      </td>
    </tr>
  )
}