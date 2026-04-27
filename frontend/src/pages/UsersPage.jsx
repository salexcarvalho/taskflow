import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as workspacesApi from '../api/workspaces'
import * as rbacApi from '../api/rbac'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'

const ROLE_LABELS = {
  owner: 'Proprietário',
  admin: 'Admin',
  manager: 'Gerente',
  member: 'Membro',
  guest: 'Convidado',
}

const ROLE_COLORS = {
  owner: 'bg-purple-100 text-purple-700 ring-1 ring-purple-200',
  admin: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)] ring-1 ring-[color:var(--color-primary-dark)]/20',
  manager: 'bg-blue-100 text-blue-700 ring-1 ring-blue-200',
  member: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  guest: 'bg-amber-100 text-amber-700 ring-1 ring-amber-200',
}

const STATUS_CONFIG = {
  active: { label: 'Ativo', dot: 'bg-emerald-500', text: 'text-emerald-600' },
  inactive: { label: 'Inativo', dot: 'bg-slate-400', text: 'text-slate-400' },
  suspended: { label: 'Suspenso', dot: 'bg-rose-500', text: 'text-rose-500' },
  pending: { label: 'Pendente', dot: 'bg-amber-400', text: 'text-amber-600' },
  removed: { label: 'Removido', dot: 'bg-slate-300', text: 'text-slate-400' },
}

const AVATAR_COLORS = [
  'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]',
  'bg-purple-100 text-purple-700',
  'bg-blue-100 text-blue-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
]

function getAvatarColor(str) {
  let hash = 0
  for (const c of (str || 'U')) hash = c.charCodeAt(0) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

function UserModal({ user, roles, canEditRole, onClose, onSave }) {
  const { register, handleSubmit } = useForm({
    defaultValues: {
      role: user?.role || 'member',
      status: user?.status || 'active',
    },
  })

  const name = user?.user_name || user?.user_email || 'Usuário'
  const initials = name.slice(0, 2).toUpperCase()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-md" role="dialog" aria-modal="true">
      <div className="dialog-panel w-full max-w-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-4 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4">
          <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${getAvatarColor(name)}`}>
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-500">{user?.user_email}</p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto task-icon-button" aria-label="Fechar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit(onSave)} className="flex flex-col gap-4 p-6">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Papel no workspace</label>
            <select className="input" disabled={!canEditRole} {...register('role')}>
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>)}
            </select>
            {!canEditRole && (
              <p className="mt-1 text-xs text-slate-400">Não é possível alterar o papel deste membro.</p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Status</label>
            <select className="input" {...register('status')}>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
              <option value="suspended">Suspenso</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit">Salvar alterações</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function UsersPage() {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editingMember, setEditingMember] = useState(null)
  const [msg, setMsg] = useState('')
  const { activeWorkspaceId } = useAuth()
  const queryClient = useQueryClient()

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const canReadMembers = Boolean(rbacMe?.permissions?.workspace_members?.read)
  const canManageMembers = Boolean(rbacMe?.permissions?.workspace_members?.manage)
  const canInviteMembers = Boolean(rbacMe?.permissions?.workspace_members?.invite)
  const actorRole = rbacMe?.membership?.role || null

  const assignableRoles =
    actorRole === 'owner' || rbacMe?.platform_role === 'super_admin'
      ? ['admin', 'manager', 'member', 'guest']
      : actorRole === 'admin'
      ? ['manager', 'member', 'guest']
      : ['member', 'guest']

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'members'],
    queryFn: () => workspacesApi.getWorkspaceMembers(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId && canReadMembers),
  })

  const { data: invites = [] } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'invites'],
    queryFn: () => workspacesApi.getWorkspaceInvites(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId && canReadMembers),
  })

  const updateMemberMutation = useMutation({
    mutationFn: ({ userId, payload }) =>
      workspacesApi.updateWorkspaceMember(activeWorkspaceId, userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'members'] })
      setEditingMember(null)
      setMsg('Membro atualizado com sucesso.')
      setTimeout(() => setMsg(''), 3000)
    },
    onError: (error) => {
      console.error('updateMember error:', error)
      setMsg('Erro ao atualizar membro.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const inviteForm = useForm({ defaultValues: { email: '', role: 'member' } })

  const createInviteMutation = useMutation({
    mutationFn: (payload) => workspacesApi.createWorkspaceInvite(activeWorkspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
      inviteForm.reset()
      setMsg('Convite enviado com sucesso.')
      setTimeout(() => setMsg(''), 3000)
    },
    onError: () => {
      setMsg('Erro ao enviar convite.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const cancelInviteMutation = useMutation({
    mutationFn: (inviteId) => workspacesApi.cancelWorkspaceInvite(activeWorkspaceId, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
    },
  })

  const filtered = members.filter((m) => {
    const name = m.user_name || m.user_email || ''
    const matchSearch = !search || name.toLowerCase().includes(search.toLowerCase()) || (m.user_email || '').toLowerCase().includes(search.toLowerCase())
    const matchRole = !roleFilter || m.role === roleFilter
    return matchSearch && matchRole
  })

  const totalMembers = members.length
  const pendingInvites = invites.filter((i) => i.status === 'pending').length
  const activeMembers = members.filter((m) => m.status === 'active').length

  const stats = [
    { label: 'Membros totais', value: totalMembers, icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
    { label: 'Membros ativos', value: activeMembers, icon: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3', accent: true },
    { label: 'Convites pendentes', value: pendingInvites, icon: 'M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z' },
  ]

  return (
    <div className="space-y-6">
      {/* Título + stats */}
      <Card soft className="page-hero flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Gestão de Equipe</h1>
          <p className="mt-1 text-slate-500">Controle acessos, permissões e visualize quem está no fluxo.</p>
        </div>
      </Card>

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className={`flex items-center gap-4 rounded-xl border px-5 py-4 ${s.accent ? 'border-[color:var(--color-primary-dark)]/30 bg-[color:var(--color-primary-light)]' : 'border-[color:var(--border)] bg-[color:var(--bg-surface)]'}`}>
            <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${s.accent ? 'bg-[color:var(--color-primary-dark)] text-white' : 'bg-[color:var(--bg-elevated)] text-slate-500'}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
                <path d={s.icon} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</p>
              <p className={`mt-0.5 text-3xl font-heading font-bold ${s.accent ? 'text-[color:var(--color-primary-dark)]' : 'text-slate-900'}`}>{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">{msg}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_280px]">
        {/* Coluna principal */}
        <div className="space-y-3">
          {/* Barra de busca + filtro */}
          <div className="field-toolbar">
            <div className="field-grow relative">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input
                type="search"
                className="input h-10 pl-9 text-sm"
                placeholder="Buscar por nome ou e-mail..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input select-compact h-10 text-sm"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">Todos os papéis</option>
              {['owner', 'admin', 'manager', 'member', 'guest'].map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>
              ))}
            </select>
            {(search || roleFilter) ? (
              <button type="button" onClick={() => { setSearch(''); setRoleFilter('') }} className="btn btn-ghost btn-sm">Limpar</button>
            ) : null}
          </div>

          {/* Tabela */}
          <div className="overflow-hidden rounded-xl border border-[color:var(--border)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[color:var(--border)] bg-[color:var(--bg-elevated)]">
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Usuário</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Função</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</th>
                  <th className="hidden px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 sm:table-cell">Entrou em</th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">
                      <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[color:var(--color-primary-dark)]" />
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center">
                      <p className="text-sm font-semibold text-slate-500">Nenhum membro encontrado</p>
                      <p className="mt-0.5 text-xs text-slate-400">{search || roleFilter ? 'Tente ajustar os filtros.' : 'Adicione o primeiro membro pelo painel ao lado.'}</p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((member) => {
                    const name = member.user_name || member.user_email || 'Usuário'
                    const initials = name.slice(0, 2).toUpperCase()
                    const status = STATUS_CONFIG[member.status] || STATUS_CONFIG.inactive
                    const joinDate = member.joined_at ? new Date(member.joined_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
                    return (
                      <tr key={member.id} className="group bg-[color:var(--bg-surface)] transition-colors hover:bg-[color:var(--bg-soft)]">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${getAvatarColor(name)}`}>
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">{name}</p>
                              <p className="truncate text-xs text-slate-400">{member.user_email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ROLE_COLORS[member.role] || 'bg-slate-100 text-slate-600'}`}>
                            {ROLE_LABELS[member.role] || member.role}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${status.text}`}>
                            <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                            {status.label}
                          </span>
                        </td>
                        <td className="hidden px-4 py-3.5 text-xs text-slate-400 sm:table-cell">{joinDate}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1 opacity-85 transition-opacity group-hover:opacity-100">
                            {canManageMembers ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingMember(member)}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-[color:var(--bg-elevated)] hover:text-slate-700"
                                  aria-label="Editar membro"
                                  title="Editar"
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Remover ${name} do workspace?`)) {
                                      updateMemberMutation.mutate({ userId: member.user_id, payload: { status: 'removed' } })
                                    }
                                  }}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
                  })
                )}
              </tbody>
            </table>

            {filtered.length > 0 && (
              <div className="border-t border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-2 text-xs text-slate-400">
                Mostrando {filtered.length} de {totalMembers} membros
              </div>
            )}
          </div>
        </div>

        {/* Painel lateral */}
        <div className="space-y-4">
          {canInviteMembers ? (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 text-sm font-heading font-bold text-slate-900">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[color:var(--color-primary-dark)]" aria-hidden="true">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><line x1="20" y1="8" x2="20" y2="14" /><line x1="23" y1="11" x2="17" y2="11" />
                </svg>
                Convidar membro
              </h3>
              <form
                className="space-y-3"
                onSubmit={inviteForm.handleSubmit((v) => createInviteMutation.mutate(v))}
              >
                <input
                  className="input text-sm"
                  placeholder="email@empresa.com"
                  {...inviteForm.register('email', { required: true })}
                />
                <select className="input text-sm" {...inviteForm.register('role')}>
                  {assignableRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r] || r}</option>)}
                </select>
                <Button type="submit" className="w-full" disabled={createInviteMutation.isPending}>
                  {createInviteMutation.isPending ? 'Enviando...' : 'Enviar convite'}
                </Button>
              </form>
            </Card>
          ) : null}

          <Card>
            <h3 className="mb-3 flex items-center justify-between text-sm font-heading font-bold text-slate-900">
              <span className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-amber-500" aria-hidden="true">
                  <path d="M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z" />
                </svg>
                Convites pendentes
              </span>
              {pendingInvites > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">{pendingInvites}</span>
              )}
            </h3>
            {invites.filter((i) => i.status === 'pending').length === 0 ? (
              <div className="rounded-lg border border-dashed border-[color:var(--border)] px-3 py-5 text-center">
                <p className="text-xs font-semibold text-slate-400">Sem convites ativos.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {invites.filter((i) => i.status === 'pending').map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">{inv.email}</p>
                      <p className="text-[10px] font-medium text-slate-400">{ROLE_LABELS[inv.role] || inv.role}</p>
                    </div>
                    {canInviteMembers ? (
                      <button
                        type="button"
                        onClick={() => cancelInviteMutation.mutate(inv.id)}
                        className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        Cancelar
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {editingMember ? (() => {
        const canEditRole = assignableRoles.includes(editingMember.role)
        return (
          <UserModal
            user={editingMember}
            roles={canEditRole ? assignableRoles : [editingMember.role]}
            canEditRole={canEditRole}
            onClose={() => setEditingMember(null)}
            onSave={(values) =>
              updateMemberMutation.mutate({
                userId: editingMember.user_id,
                payload: { role: values.role, status: values.status },
              })
            }
          />
        )
      })() : null}
    </div>
  )
}
