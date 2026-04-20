import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as usersApi from '../api/users'
import * as workspacesApi from '../api/workspaces'
import * as rbacApi from '../api/rbac'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'

const ROLE_COLORS = {
  owner: 'bg-purple-100 text-purple-700',
  admin: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]',
  manager: 'bg-blue-100 text-blue-700',
  member: 'bg-slate-100 text-slate-600',
  guest: 'bg-amber-100 text-amber-700',
}

const STATUS_COLORS = {
  active: 'text-emerald-600',
  inactive: 'text-slate-400',
  suspended: 'text-rose-500',
  pending: 'text-amber-500',
}

function UserModal({ user, roles, onClose, onSave }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      name: user?.name || user?.user_name || '',
      email: user?.email || user?.user_email || '',
      role: user?.role || 'member',
      status: user?.status || 'active',
    },
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-heading font-bold text-slate-900">Editar membro</h2>
        <form onSubmit={handleSubmit(onSave)} className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">Nome</label>
            <input className="input" {...register('name')} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">E-mail</label>
            <input className="input" type="email" {...register('email')} readOnly />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Papel</label>
              <select className="input" {...register('role')}>
                {roles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Status</label>
              <select className="input" {...register('status')}>
                <option value="active">Ativo</option>
                <option value="inactive">Inativo</option>
                <option value="suspended">Suspenso</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit">Salvar</Button>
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
  })

  const inviteForm = useForm({ defaultValues: { email: '', role: 'member' } })

  const createInviteMutation = useMutation({
    mutationFn: (payload) => workspacesApi.createWorkspaceInvite(activeWorkspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
      inviteForm.reset()
      setMsg('Convite enviado.')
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Gestão de Equipe</h1>
        <p className="mt-1 text-slate-500">Controle acessos, permissões e visualize quem está no fluxo.</p>
      </div>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_300px]">
        {/* Coluna principal */}
        <div className="space-y-4">
          {/* Busca + filtro */}
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              className="input h-9 flex-1 min-w-[180px] rounded-lg text-sm"
              placeholder="Buscar por nome ou e-mail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input h-9 rounded-lg text-sm"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">Todos os papéis</option>
              {['owner', 'admin', 'manager', 'member', 'guest'].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Tabela de membros */}
          <div className="overflow-x-auto rounded-lg border border-[color:var(--border)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[color:var(--border)] bg-[color:var(--bg-elevated)]">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Usuário</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Função</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--border)]">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-400">Carregando...</td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-400">Nenhum membro encontrado.</td>
                  </tr>
                ) : (
                  filtered.map((member) => (
                    <tr key={member.id} className="bg-[color:var(--bg-surface)] hover:bg-[color:var(--bg-soft)]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--color-primary-light)] text-xs font-bold text-[color:var(--color-primary-dark)]">
                            {(member.user_name || member.user_email || 'U').slice(0, 2).toUpperCase()}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{member.user_name || '—'}</p>
                            <p className="text-xs text-slate-500">{member.user_email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_COLORS[member.role] || 'bg-slate-100 text-slate-600'}`}>
                          {member.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${STATUS_COLORS[member.status] || 'text-slate-500'}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {member.status === 'active' ? 'Ativo' : member.status === 'suspended' ? 'Suspenso' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {canManageMembers ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditingMember(member)}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-[color:var(--bg-soft)] hover:text-slate-700"
                                aria-label="Editar"
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm('Remover este membro?')) {
                                    updateMemberMutation.mutate({ userId: member.user_id, payload: { status: 'removed' } })
                                  }
                                }}
                                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                aria-label="Remover"
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Convidar membro */}
          {canInviteMembers ? (
            <Card>
              <h3 className="mb-3 text-sm font-heading font-bold text-slate-900">Convidar membro</h3>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={inviteForm.handleSubmit((v) => createInviteMutation.mutate(v))}
              >
                <input
                  className="input h-9 flex-1 min-w-[200px] rounded-lg text-sm"
                  placeholder="email@empresa.com"
                  {...inviteForm.register('email', { required: true })}
                />
                <select className="input h-9 rounded-lg text-sm" {...inviteForm.register('role')}>
                  {assignableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <Button type="submit" size="sm" disabled={createInviteMutation.isPending}>Convidar</Button>
              </form>
            </Card>
          ) : null}
        </div>

        {/* Painel lateral */}
        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 text-sm font-heading font-bold text-slate-900">Convites pendentes</h3>
            {invites.filter((i) => i.status === 'pending').length === 0 ? (
              <p className="text-xs text-slate-400">Sem convites ativos.</p>
            ) : (
              <div className="space-y-2">
                {invites.filter((i) => i.status === 'pending').map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 rounded-md border border-[color:var(--border)] px-3 py-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{inv.email}</p>
                      <p className="text-[10px] text-slate-500">{inv.role}</p>
                    </div>
                    {canInviteMembers ? (
                      <button
                        type="button"
                        onClick={() => cancelInviteMutation.mutate(inv.id)}
                        className="text-xs text-rose-500 hover:text-rose-700"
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

      {/* Stats footer */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Membros Totais', value: totalMembers },
          { label: 'Convites Pendentes', value: pendingInvites },
          { label: 'Membros Ativos', value: activeMembers },
        ].map((stat) => (
          <div key={stat.label} className="rounded-lg border-l-4 border-[color:var(--color-primary-dark)] bg-[color:var(--bg-surface)] pl-4 pr-3 py-3 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-0.5 text-2xl font-heading font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      {editingMember ? (
        <UserModal
          user={editingMember}
          roles={assignableRoles}
          onClose={() => setEditingMember(null)}
          onSave={(values) =>
            updateMemberMutation.mutate({
              userId: editingMember.user_id,
              payload: { role: values.role, status: values.status },
            })
          }
        />
      ) : null}
    </div>
  )
}
