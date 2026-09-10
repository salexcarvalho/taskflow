import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as workspacesApi from '../api/workspaces'
import * as rbacApi from '../api/rbac'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui'
import InvitePanel from '../features/users/components/InvitePanel'
import MembersTable from '../features/users/components/MembersTable'
import PendingInvitesCard from '../features/users/components/PendingInvitesCard'
import TeamStats from '../features/users/components/TeamStats'
import UserFilters from '../features/users/components/UserFilters'
import UserModal from '../features/users/components/UserModal'
import { filterMembers } from '../features/users/utils/usersDisplay'

function normalizeOptionalText(value) {
  const normalized = typeof value === 'string' ? value.trim() : value
  return normalized ? normalized : null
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
  const inviteForm = useForm({ defaultValues: { email: '', role: 'member' } })

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const canReadMembers = Boolean(rbacMe?.permissions?.workspace_members?.read)
  const canManageMembers = Boolean(rbacMe?.permissions?.workspace_members?.manage)
  const canInviteMembers = Boolean(rbacMe?.permissions?.workspace_members?.invite)
  const actorRole = rbacMe?.membership?.role === 'owner' ? 'admin' : (rbacMe?.membership?.role || null)
  const assignableRoles = actorRole === 'admin' || rbacMe?.platform_role === 'super_admin'
    ? ['admin', 'manager', 'member', 'guest']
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

  const showMessage = (message) => {
    setMsg(message)
    setTimeout(() => setMsg(''), 3000)
  }

  const updateMemberMutation = useMutation({
    mutationFn: ({ userId, payload }) =>
      workspacesApi.updateWorkspaceMember(activeWorkspaceId, userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'members'] })
      setEditingMember(null)
      showMessage('Membro atualizado com sucesso.')
    },
    onError: (error) => {
      showMessage(error?.response?.data?.detail || 'Erro ao atualizar membro.')
    },
    onError: (error) => {
      console.error('updateMember error:', error)
      setMsg('Erro ao atualizar membro.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const createInviteMutation = useMutation({
    mutationFn: (payload) => workspacesApi.createWorkspaceInvite(activeWorkspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
      inviteForm.reset()
      showMessage('Convite enviado com sucesso.')
    },
    onError: () => {
      showMessage('Erro ao enviar convite.')
    },
  })

  const cancelInviteMutation = useMutation({
    mutationFn: (inviteId) => workspacesApi.cancelWorkspaceInvite(activeWorkspaceId, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
    },
  })

  const filteredMembers = useMemo(() => filterMembers(members, search, roleFilter), [members, search, roleFilter])
  const pendingInvites = useMemo(() => invites.filter((invite) => invite.status === 'pending'), [invites])
  const stats = useMemo(() => ({
    activeMembers: members.filter((member) => member.status === 'active').length,
    pendingInvites: pendingInvites.length,
    totalMembers: members.length,
  }), [members, pendingInvites.length])

  const handleRemoveMember = (member, name) => {
    if (window.confirm(`Remover ${name} do workspace?`)) {
      updateMemberMutation.mutate({ userId: member.user_id, payload: { status: 'removed' } })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card soft className="page-hero flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Gestão de Equipe</h1>
          <p className="mt-1 text-slate-500">Consulte e edite os dados completos dos usuários do workspace, além de controlar acesso e status.</p>
        </div>
      </Card>

      <TeamStats stats={stats} />

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">{msg}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-3">
          <UserFilters
            roleFilter={roleFilter}
            search={search}
            setRoleFilter={setRoleFilter}
            setSearch={setSearch}
          />
          <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-3 text-xs text-slate-500">
            Clique em editar para abrir a ficha completa do usuário com dados cadastrais, contato, endereço, status da conta e situação no workspace.
          </div>
          <MembersTable
            canManageMembers={canManageMembers}
            filteredMembers={filteredMembers}
            isLoading={isLoading}
            onEditMember={setEditingMember}
            onRemoveMember={handleRemoveMember}
            totalMembers={members.length}
            updateMemberMutation={updateMemberMutation}
          />
        </div>

        <div className="space-y-4 xl:sticky xl:top-4 xl:self-start">
          {canInviteMembers ? (
            <InvitePanel
              assignableRoles={assignableRoles}
              createInviteMutation={createInviteMutation}
              inviteForm={inviteForm}
            />
          ) : null}
          <PendingInvitesCard
            canInviteMembers={canInviteMembers}
            cancelInviteMutation={cancelInviteMutation}
            pendingInvites={pendingInvites}
            pendingInvitesCount={pendingInvites.length}
          />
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