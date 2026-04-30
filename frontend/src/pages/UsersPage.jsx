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

function buildMemberPayload(values) {
  return {
    role: values.role,
    status: values.status,
    name: values.name.trim(),
    email: values.email.trim(),
    is_active: values.is_active === 'active',
    cpf: normalizeOptionalText(values.cpf),
    phone_primary: normalizeOptionalText(values.phone_primary),
    phone_secondary: normalizeOptionalText(values.phone_secondary),
    address_zipcode: normalizeOptionalText(values.address_zipcode),
    address_street: normalizeOptionalText(values.address_street),
    address_number: normalizeOptionalText(values.address_number),
    address_complement: normalizeOptionalText(values.address_complement),
    address_district: normalizeOptionalText(values.address_district),
    address_city: normalizeOptionalText(values.address_city),
    address_state: normalizeOptionalText(values.address_state),
  }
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

      {editingMember ? (
        <UserModal
          user={editingMember}
          isSaving={updateMemberMutation.isPending}
          roles={assignableRoles}
          onClose={() => setEditingMember(null)}
          onSave={(values) =>
            updateMemberMutation.mutate({
              userId: editingMember.user_id,
              payload: buildMemberPayload(values),
            })
          }
        />
      ) : null}
    </div>
  )
}