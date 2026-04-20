import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as workspacesApi from '../api/workspaces'
import * as rbacApi from '../api/rbac'
import { Button, Card } from '../components/ui'

const statusOptions = ['active', 'suspended', 'removed']

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('branding')
  const [saveMessage, setSaveMessage] = useState('')
  const [transferTargetUserId, setTransferTargetUserId] = useState('')
  const [previousOwnerRole, setPreviousOwnerRole] = useState('admin')
  const { workspaces, activeWorkspaceId, refreshWorkspaces } = useAuth()
  const {
    favorites,
    removeFavorite,
    preferences,
    setPreference,
    theme,
    setTheme,
    getWorkspaceBranding,
    updateWorkspaceBranding,
  } = useUI()

  const queryClient = useQueryClient()

  const workspace = useMemo(
    () => workspaces.find((entry) => entry.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  )

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const canReadMembers = Boolean(rbacMe?.permissions?.workspace_members?.read)
  const canInviteMembers = Boolean(rbacMe?.permissions?.workspace_members?.invite)
  const canManageMembers = Boolean(rbacMe?.permissions?.workspace_members?.manage)
  const actorWorkspaceRole = rbacMe?.membership?.role || null

  const assignableRoles = useMemo(() => {
    if (actorWorkspaceRole === 'owner' || rbacMe?.platform_role === 'super_admin') {
      return ['admin', 'manager', 'member', 'guest']
    }
    if (actorWorkspaceRole === 'admin') {
      return ['manager', 'member', 'guest']
    }
    if (actorWorkspaceRole === 'manager') {
      return ['member', 'guest']
    }
    return ['member', 'guest']
  }, [actorWorkspaceRole, rbacMe?.platform_role])
  const canTransferOwnership = actorWorkspaceRole === 'owner' || rbacMe?.platform_role === 'super_admin'

  const tabs = useMemo(() => {
    const base = [
      { id: 'branding', label: 'Branding' },
      { id: 'favorites', label: 'Favoritos' },
      { id: 'preferences', label: 'Preferências' },
    ]
    if (canReadMembers || canManageMembers || canInviteMembers) {
      return [
        base[0],
        base[1],
        { id: 'users', label: 'Usuários e RBAC' },
        base[2],
      ]
    }
    return base
  }, [canReadMembers, canManageMembers, canInviteMembers])

  useEffect(() => {
    if (activeTab === 'users' && !tabs.some((tab) => tab.id === 'users')) {
      setActiveTab('branding')
    }
  }, [activeTab, tabs])

  const branding = getWorkspaceBranding(activeWorkspaceId) || {}

  const brandingForm = useForm({
    defaultValues: {
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      primaryColor: branding.primaryColor || '#0f766e',
      logoDataUrl: branding.logoDataUrl || '',
    },
  })

  useEffect(() => {
    brandingForm.reset({
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      primaryColor: branding.primaryColor || '#0f766e',
      logoDataUrl: branding.logoDataUrl || '',
    })
  }, [workspace?.name, workspace?.description, branding.primaryColor, branding.logoDataUrl, brandingForm])

  const inviteForm = useForm({
    defaultValues: {
      email: '',
      role: 'member',
    },
  })

  const { data: members = [] } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'members'],
    queryFn: () => workspacesApi.getWorkspaceMembers(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId && canReadMembers),
  })

  const { data: invites = [] } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'invites'],
    queryFn: () => workspacesApi.getWorkspaceInvites(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId && canReadMembers),
  })
  const transferableMembers = useMemo(
    () => members.filter((member) => member.status === 'active' && member.user_id !== workspace?.owner_id),
    [members, workspace?.owner_id]
  )
  const ownerMember = useMemo(
    () => members.find((member) => member.user_id === workspace?.owner_id) || null,
    [members, workspace?.owner_id]
  )

  const updateWorkspaceMutation = useMutation({
    mutationFn: (payload) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, payload),
    onSuccess: async () => {
      await refreshWorkspaces()
      setSaveMessage('Branding salvo com sucesso.')
    },
  })

  const createInviteMutation = useMutation({
    mutationFn: (payload) => workspacesApi.createWorkspaceInvite(activeWorkspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
      inviteForm.reset()
      setSaveMessage('Convite enviado.')
    },
  })

  const updateMemberMutation = useMutation({
    mutationFn: ({ userId, payload }) => workspacesApi.updateWorkspaceMember(activeWorkspaceId, userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'members'] })
      setSaveMessage('Permissões atualizadas.')
    },
  })

  const cancelInviteMutation = useMutation({
    mutationFn: (inviteId) => workspacesApi.cancelWorkspaceInvite(activeWorkspaceId, inviteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'invites'] })
      setSaveMessage('Convite cancelado.')
    },
  })
  const transferOwnershipMutation = useMutation({
    mutationFn: ({ targetUserId, previousRole }) =>
      workspacesApi.transferWorkspaceOwnership(activeWorkspaceId, {
        target_user_id: targetUserId,
        previous_owner_role: previousRole,
      }),
    onSuccess: async () => {
      await refreshWorkspaces()
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'members'] })
      queryClient.invalidateQueries({ queryKey: ['rbac', 'me', activeWorkspaceId] })
      setTransferTargetUserId('')
      setPreviousOwnerRole('admin')
      setSaveMessage('Ownership transferido com sucesso.')
    },
  })

  const onSaveBranding = brandingForm.handleSubmit(async (values) => {
    updateWorkspaceBranding(activeWorkspaceId, {
      primaryColor: values.primaryColor,
      logoDataUrl: values.logoDataUrl,
      name: values.workspaceName,
    })

    updateWorkspaceMutation.mutate({
      name: values.workspaceName,
      branding_logo_url: values.logoDataUrl || null,
      branding_primary_color: values.primaryColor || null,
      theme_preference: theme,
      focus_timer_preferences: JSON.stringify({
        alert30: preferences.focusAlert30Enabled,
        alert60: preferences.focusAlert60Enabled,
        autoStart: preferences.timerAutoStart,
      }),
    })

    if (workspace) {
      workspacesApi.updateWorkspace(activeWorkspaceId, {
        name: values.workspaceName,
        description: values.workspaceDescription || null,
      }).catch(() => undefined)
    }
  })

  const persistPreferences = (nextPreferences, nextTheme = theme) => {
    if (!activeWorkspaceId) return
    updateWorkspaceMutation.mutate({
      theme_preference: nextTheme,
      focus_timer_preferences: JSON.stringify({
        alert30: nextPreferences.focusAlert30Enabled,
        alert60: nextPreferences.focusAlert60Enabled,
        autoStart: nextPreferences.timerAutoStart,
      }),
    })
  }

  const handlePreferenceToggle = (key, value) => {
    const nextPreferences = { ...preferences, [key]: value }
    setPreference(key, value)
    persistPreferences(nextPreferences)
  }

  const onUploadLogo = async (file) => {
    if (!file) return
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })

    brandingForm.setValue('logoDataUrl', String(dataUrl))
  }

  useEffect(() => {
    if (!saveMessage) return undefined
    const timeout = window.setTimeout(() => setSaveMessage(''), 3500)
    return () => window.clearTimeout(timeout)
  }, [saveMessage])

  return (
    <div className="space-y-6">
      <Card soft>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-slate-600">Branding, favoritos, permissões e preferências do workspace.</p>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[220px_1fr]">
        <Card>
          <nav className="space-y-2" aria-label="Abas de configuração">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </Card>

        <div className="space-y-5">
          {saveMessage ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {saveMessage}
            </div>
          ) : null}

          {activeTab === 'branding' ? (
            <Card>
              <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Branding do workspace</h2>
              <form onSubmit={onSaveBranding} className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="workspace-name">Nome do workspace</label>
                  <input id="workspace-name" className="input" {...brandingForm.register('workspaceName', { required: true })} />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="workspace-description">Descrição</label>
                  <textarea id="workspace-description" className="input" rows={3} {...brandingForm.register('workspaceDescription')} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="workspace-color">Cor primária</label>
                    <input id="workspace-color" type="color" className="h-11 w-full rounded-lg border border-slate-300 bg-white" {...brandingForm.register('primaryColor')} />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="workspace-logo">Logotipo</label>
                    <input
                      id="workspace-logo"
                      type="file"
                      accept="image/*"
                      className="input"
                      onChange={(event) => onUploadLogo(event.target.files?.[0])}
                    />
                  </div>
                </div>

                {brandingForm.watch('logoDataUrl') ? (
                  <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <img src={brandingForm.watch('logoDataUrl')} alt="Prévia do logo" className="h-12 w-12 rounded-lg object-cover" />
                    <button
                      type="button"
                      onClick={() => brandingForm.setValue('logoDataUrl', '')}
                      className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Remover logo
                    </button>
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" disabled={updateWorkspaceMutation.isPending}>
                    {updateWorkspaceMutation.isPending ? 'Salvando...' : 'Salvar branding'}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          {activeTab === 'favorites' ? (
            <Card>
              <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Favoritos</h2>
              {favorites.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum favorito salvo.</p>
              ) : (
                <ul className="space-y-2">
                  {favorites.map((favorite) => (
                    <li key={`${favorite.type}:${favorite.id}`} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-900">{favorite.label}</p>
                        <p className="text-xs uppercase tracking-wide text-slate-500">{favorite.type}</p>
                      </div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeFavorite(favorite.type, favorite.id)}>
                        Remover
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {activeTab === 'users' ? (
            <div className="space-y-5">
              {canInviteMembers ? (
                <Card>
                <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Convidar membro</h2>
                <form
                  className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px_auto]"
                  onSubmit={inviteForm.handleSubmit((values) => createInviteMutation.mutate(values))}
                >
                  <input className="input" placeholder="email@empresa.com" {...inviteForm.register('email', { required: true })} />
                  <select className="input" {...inviteForm.register('role')}>
                    {assignableRoles.map((role) => (
                      <option key={role} value={role}>{role}</option>
                    ))}
                  </select>
                  <Button type="submit" disabled={createInviteMutation.isPending}>Convidar</Button>
                </form>
                </Card>
              ) : null}

              {canReadMembers ? (
                <Card>
                <h3 className="mb-3 text-lg font-heading font-semibold text-slate-900">Membros</h3>
                <div className="space-y-2">
                  {members.map((member) => (
                    <div key={member.id} className="rounded-lg border border-slate-200 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="font-semibold text-slate-900">{member.user_name || member.user_email || `User #${member.user_id}`}</p>
                        <p className="text-xs uppercase tracking-wide text-slate-500">{member.user_email}</p>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {(() => {
                          const memberRoleOptions = assignableRoles.includes(member.role)
                            ? assignableRoles
                            : [member.role, ...assignableRoles]
                          return (
                        <select
                          className="input"
                          defaultValue={member.role}
                          disabled={!canManageMembers}
                          onChange={(event) => updateMemberMutation.mutate({
                            userId: member.user_id,
                            payload: { role: event.target.value },
                          })}
                        >
                          {memberRoleOptions.map((role) => (
                            <option key={role} value={role}>{role}</option>
                          ))}
                        </select>
                          )
                        })()}

                        <select
                          className="input"
                          defaultValue={member.status}
                          disabled={!canManageMembers}
                          onChange={(event) => updateMemberMutation.mutate({
                            userId: member.user_id,
                            payload: { status: event.target.value },
                          })}
                        >
                          {statusOptions.map((status) => (
                            <option key={status} value={status}>{status}</option>
                          ))}
                        </select>

                        <p className="self-center text-sm text-slate-500">join: {member.joined_at ? new Date(member.joined_at).toLocaleDateString('pt-BR') : '-'}</p>
                      </div>
                    </div>
                  ))}
                </div>
                </Card>
              ) : null}

              {canTransferOwnership ? (
                <Card>
                  <h3 className="mb-3 text-lg font-heading font-semibold text-slate-900">Transferir ownership</h3>
                  <p className="mb-3 text-sm text-slate-500">
                    Owner atual:{' '}
                    <span className="font-semibold text-slate-700">
                      {ownerMember?.user_name || ownerMember?.user_email || `User #${workspace?.owner_id || '-'}`}
                    </span>
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px_auto]">
                    <select
                      className="input"
                      value={transferTargetUserId}
                      onChange={(event) => setTransferTargetUserId(event.target.value)}
                    >
                      <option value="">Selecione o novo owner</option>
                      {transferableMembers.map((member) => (
                        <option key={member.user_id} value={member.user_id}>
                          {member.user_name || member.user_email || `User #${member.user_id}`} ({member.role})
                        </option>
                      ))}
                    </select>

                    <select
                      className="input"
                      value={previousOwnerRole}
                      onChange={(event) => setPreviousOwnerRole(event.target.value)}
                    >
                      <option value="admin">admin</option>
                      <option value="manager">manager</option>
                      <option value="member">member</option>
                    </select>

                    <Button
                      type="button"
                      disabled={!transferTargetUserId || transferOwnershipMutation.isPending}
                      onClick={() => {
                        const confirmed = window.confirm(
                          'Confirma a transferência de ownership? Esta ação altera governança do workspace.'
                        )
                        if (!confirmed) return
                        transferOwnershipMutation.mutate({
                          targetUserId: Number(transferTargetUserId),
                          previousRole: previousOwnerRole,
                        })
                      }}
                    >
                      {transferOwnershipMutation.isPending ? 'Transferindo...' : 'Transferir'}
                    </Button>
                  </div>
                </Card>
              ) : null}

              {canReadMembers ? (
                <Card>
                <h3 className="mb-3 text-lg font-heading font-semibold text-slate-900">Convites pendentes</h3>
                {invites.length === 0 ? (
                  <p className="text-sm text-slate-500">Sem convites ativos.</p>
                ) : (
                  <ul className="space-y-2">
                    {invites.map((invite) => (
                      <li key={invite.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                        <div>
                          <p className="font-semibold text-slate-900">{invite.email}</p>
                          <p className="text-xs text-slate-500">{invite.role} - {invite.status}</p>
                        </div>
                        {invite.status === 'pending' ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => cancelInviteMutation.mutate(invite.id)}
                            disabled={!canInviteMembers || cancelInviteMutation.isPending}
                          >
                            Cancelar
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                </Card>
              ) : null}

              {!canReadMembers && !canInviteMembers ? (
                <Card>
                  <p className="text-sm text-slate-500">
                    Seu papel atual não possui acesso de gestão de usuários neste workspace.
                  </p>
                </Card>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'preferences' ? (
            <Card>
              <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Preferências</h2>
              <div className="space-y-3">
                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Tema</span>
                  <select
                    className="input max-w-[160px]"
                    value={theme}
                    onChange={(event) => {
                      const nextTheme = event.target.value
                      setTheme(nextTheme)
                      persistPreferences(preferences, nextTheme)
                    }}
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                  </select>
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Notificações</span>
                  <input
                    type="checkbox"
                    checked={preferences.notificationsEnabled}
                    onChange={(event) => handlePreferenceToggle('notificationsEnabled', event.target.checked)}
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Alerta de 30 minutos</span>
                  <input
                    type="checkbox"
                    checked={preferences.focusAlert30Enabled}
                    onChange={(event) => handlePreferenceToggle('focusAlert30Enabled', event.target.checked)}
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Alerta de 60 minutos</span>
                  <input
                    type="checkbox"
                    checked={preferences.focusAlert60Enabled}
                    onChange={(event) => handlePreferenceToggle('focusAlert60Enabled', event.target.checked)}
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Auto iniciar timer</span>
                  <input
                    type="checkbox"
                    checked={preferences.timerAutoStart}
                    onChange={(event) => handlePreferenceToggle('timerAutoStart', event.target.checked)}
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Ocultar sidebar</span>
                  <input
                    type="checkbox"
                    checked={preferences.hideSidebar === true}
                    onChange={(event) => handlePreferenceToggle('hideSidebar', event.target.checked)}
                  />
                </label>

                <label className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-700">Ocultar header</span>
                  <input
                    type="checkbox"
                    checked={preferences.hideHeader === true}
                    onChange={(event) => handlePreferenceToggle('hideHeader', event.target.checked)}
                  />
                </label>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
