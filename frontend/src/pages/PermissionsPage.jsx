import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as rbacApi from '../api/rbac'
import * as workspacesApi from '../api/workspaces'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'
import { parseSecurityPreferences, serializeSecurityPreferences } from '../lib/securityPreferences'

const ROLES = [
  { id: 'owner', label: 'Proprietário', description: 'Controle total do sistema' },
  { id: 'admin', label: 'Administrador', description: 'Controle total do sistema' },
  { id: 'manager', label: 'Gestor', description: 'Gestão de equipes e projetos' },
  { id: 'member', label: 'Editor', description: 'Criação e edição de conteúdo' },
  { id: 'guest', label: 'Visualizador', description: 'Acesso apenas para leitura' },
]
const BUILTIN_ROLE_IDS = new Set(ROLES.map((role) => role.id))

const RESOURCE_META = {
  board: { label: 'Quadros', icon: '⊞' },
  task: { label: 'Tarefas', icon: '✓' },
  plan: { label: 'Planos', icon: '⊟' },
  client: { label: 'Clientes', icon: '◫' },
  focus: { label: 'Foco', icon: '◔' },
  billing: { label: 'Financeiro', icon: '⊠' },
  workspace_members: { label: 'Equipe', icon: '⊡' },
  audit: { label: 'Auditoria', icon: '☰' },
  notification: { label: 'Notificações', icon: '✉' },
  rbac: { label: 'RBAC', icon: '⚙' },
}

const ACTION_ORDER = ['read', 'create', 'write', 'write_any', 'delete', 'invite', 'manage', 'use']
const ACTION_LABELS = {
  read: 'VER',
  create: 'CRIAR',
  write: 'EDITAR',
  write_any: 'EDITAR TODOS',
  delete: 'EXCLUIR',
  invite: 'CONVIDAR',
  manage: 'GERENCIAR',
  use: 'USAR',
}

const DEFAULT_PERMISSION_MATRIX = {
  board: { read: ['owner', 'admin', 'manager', 'member', 'guest'], create: ['owner', 'admin', 'manager'], write: ['owner', 'admin', 'manager'], delete: ['owner', 'admin', 'manager'] },
  task: { read: ['owner', 'admin', 'manager', 'member', 'guest'], create: ['owner', 'admin', 'manager', 'member'], write_any: ['owner', 'admin', 'manager'], delete: ['owner', 'admin', 'manager'] },
  plan: { read: ['owner', 'admin', 'manager', 'member', 'guest'], create: ['owner', 'admin', 'manager'], write: ['owner', 'admin', 'manager'], delete: ['owner', 'admin', 'manager'] },
  client: { read: ['owner', 'admin', 'manager', 'member', 'guest'], create: ['owner', 'admin', 'manager', 'member'], write: ['owner', 'admin', 'manager', 'member'], delete: ['owner', 'admin', 'manager'] },
  focus: { use: ['owner', 'admin', 'manager', 'member', 'guest'] },
  billing: { manage: ['owner', 'admin'] },
  workspace_members: { read: ['owner', 'admin', 'manager'], invite: ['owner', 'admin', 'manager'], manage: ['owner', 'admin'] },
  audit: { read: ['owner', 'admin', 'manager'] },
  notification: { read: ['owner', 'admin', 'manager', 'member', 'guest'], write: ['owner', 'admin', 'manager', 'member', 'guest'] },
  rbac: { read: ['owner', 'admin', 'manager', 'member', 'guest'] },
}

function clonePermissionMatrix(matrix) {
  return Object.fromEntries(
    Object.entries(matrix).map(([resource, actions]) => [
      resource,
      Object.fromEntries(
        Object.entries(actions).map(([action, allowedRoles]) => [action, [...allowedRoles]]),
      ),
    ]),
  )
}

function getRoleMeta(roleId, roleLabels = {}) {
  const builtinRole = ROLES.find((role) => role.id === roleId)
  if (builtinRole) {
    return builtinRole
  }

  return {
    id: roleId,
    label: roleLabels[roleId] || roleId,
    description: 'Papel customizado do workspace.',
  }
}

export default function PermissionsPage() {
  const [selectedRole, setSelectedRole] = useState('admin')
  const [detailTab, setDetailTab] = useState('general')
  const [localMatrix, setLocalMatrix] = useState(null)
  const [msg, setMsg] = useState('')
  const [newRoleName, setNewRoleName] = useState('')
  const [showCreateRoleForm, setShowCreateRoleForm] = useState(false)
  const [editingRoleName, setEditingRoleName] = useState('')
  const [securityPrefs, setSecurityPrefs] = useState(() => parseSecurityPreferences(null))
  const { activeWorkspaceId } = useAuth()
  const queryClient = useQueryClient()

  const { data: workspaceSettings } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'settings', 'permissions'],
    queryFn: () => workspacesApi.getWorkspaceSettings(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  useEffect(() => {
    setSecurityPrefs(parseSecurityPreferences(workspaceSettings?.security_preferences))
  }, [workspaceSettings?.security_preferences])

  const { data: rbacMatrix } = useQuery({
    queryKey: ['rbac', 'matrix', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMatrix(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: rbacMe } = useQuery({
    queryKey: ['rbac', 'me', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMe(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: workspaceMembers = [] } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'members', 'rbac'],
    queryFn: () => workspacesApi.getWorkspaceMembers(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const canManageOwnerRole = rbacMe?.membership?.role === 'owner' || rbacMe?.platform_role === 'super_admin'
  const roleLabels = rbacMatrix?.role_labels || Object.fromEntries(ROLES.map((role) => [role.id, role.label]))
  const availableRoles = (rbacMatrix?.roles || ROLES.map((role) => role.id)).filter(
    (role) => role !== 'super_admin' && (canManageOwnerRole || role !== 'owner'),
  )
  const currentMatrix = localMatrix ?? rbacMatrix?.permissions ?? DEFAULT_PERMISSION_MATRIX
  const resourceEntries = Object.entries(currentMatrix)
  const actionColumns = ACTION_ORDER.filter((action) => resourceEntries.some(([, actions]) => action in actions))

  useEffect(() => {
    if (availableRoles.length && !availableRoles.includes(selectedRole)) {
      setSelectedRole(availableRoles[0])
      setLocalMatrix(null)
    }
  }, [availableRoles, selectedRole])

  useEffect(() => {
    if (!selectedRole) {
      setEditingRoleName('')
      return
    }
    setEditingRoleName(roleLabels[selectedRole] || getRoleMeta(selectedRole, roleLabels).label)
  }, [roleLabels, selectedRole])

  const toggle = (resourceId, action) => {
    setLocalMatrix((prev) => {
      const base = clonePermissionMatrix(prev ?? currentMatrix)
      const rolesForAction = new Set(base[resourceId]?.[action] ?? [])
      if (rolesForAction.has(selectedRole)) {
        rolesForAction.delete(selectedRole)
      } else {
        rolesForAction.add(selectedRole)
      }

      return {
        ...base,
        [resourceId]: {
          ...base[resourceId],
          [action]: Array.from(rolesForAction).sort(
            (left, right) => availableRoles.indexOf(left) - availableRoles.indexOf(right),
          ),
        },
      }
    })
  }

  const handleRoleChange = (roleId) => {
    setSelectedRole(roleId)
    setLocalMatrix(null)
  }

  const showMessage = (value) => {
    setMsg(value)
    setTimeout(() => setMsg(''), 3000)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const changes = []
      for (const [resource, actions] of Object.entries(currentMatrix)) {
        for (const [action, allowedRoles] of Object.entries(actions)) {
          changes.push({
            role: selectedRole,
            resource,
            action,
            allowed: allowedRoles.includes(selectedRole),
          })
        }
      }
      // POST each change — backend endpoint PATCH /rbac/matrix
      for (const change of changes) {
        if (rbacApi.updateRbacMatrix) {
          await rbacApi.updateRbacMatrix(activeWorkspaceId, change)
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rbac', 'matrix'] })
      showMessage('Permissões salvas com sucesso.')
    },
    onError: () => showMessage('Não foi possível salvar as permissões do papel.'),
  })

  const createRoleMutation = useMutation({
    mutationFn: ({ name }) => rbacApi.createRbacRole(activeWorkspaceId, { name }),
    onSuccess: (payload) => {
      queryClient.invalidateQueries({ queryKey: ['rbac', 'matrix'] })
      setSelectedRole(payload.role)
      setNewRoleName('')
      setShowCreateRoleForm(false)
      showMessage('Novo papel criado com sucesso.')
    },
    onError: (error) => {
      showMessage(error?.response?.data?.detail || 'Não foi possível criar o papel.')
    },
  })

  const renameRoleMutation = useMutation({
    mutationFn: ({ roleId, name }) => rbacApi.renameRbacRole(activeWorkspaceId, roleId, { name }),
    onSuccess: (payload) => {
      queryClient.invalidateQueries({ queryKey: ['rbac', 'matrix'] })
      setEditingRoleName(payload.label)
      showMessage('Nome do papel atualizado com sucesso.')
    },
    onError: (error) => {
      showMessage(error?.response?.data?.detail || 'Não foi possível renomear o papel.')
    },
  })

  const handleReset = () => {
    setLocalMatrix(null)
    showMessage('Permissões resetadas para o padrão.')
  }

  const saveSecurityMutation = useMutation({
    mutationFn: (nextPrefs) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, {
      security_preferences: serializeSecurityPreferences(nextPrefs),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', activeWorkspaceId, 'settings'] })
      showMessage('Políticas detalhadas salvas com sucesso.')
    },
    onError: () => {
      showMessage('Não foi possível salvar as políticas detalhadas.')
    },
  })

  const updateSecurityPreference = (field, value) => {
    const nextPrefs = { ...securityPrefs, [field]: value }
    setSecurityPrefs(nextPrefs)
    saveSecurityMutation.mutate(nextPrefs)
  }

  const selectedRoleMeta = getRoleMeta(selectedRole, roleLabels)
  const canRenameSelectedRole = Boolean(selectedRole) && !BUILTIN_ROLE_IDS.has(selectedRole)
  const detailTabLabels = {
    general: 'Geral',
    security: 'Segurança',
    notifications: 'Notificações',
  }

  const userCounts = workspaceMembers.reduce((acc, member) => {
    if (!member?.role || member.status !== 'active') {
      return acc
    }
    acc[member.role] = (acc[member.role] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Governança de acesso</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Permissões e Papéis (RBAC)</h1>
        <p className="mt-1 text-slate-500">
          Gerencie as funções da sua organização e defina níveis de acesso granulares.
        </p>
      </Card>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
        {/* Painel de papéis */}
        <div className="space-y-3">
          <Card>
            <h2 className="mb-3 flex items-center justify-between text-sm font-heading font-bold text-slate-900">
              <span>Papéis Ativos</span>
              <span className="rounded-full bg-[color:var(--color-primary-light)] px-2 py-0.5 text-xs font-bold text-[color:var(--color-primary-dark)]">
                {availableRoles.length} Ativos
              </span>
            </h2>
            <div className="space-y-1.5">
              {availableRoles.map((roleId) => {
                const role = getRoleMeta(roleId, roleLabels)
                return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleRoleChange(role.id)}
                  className={`interactive-lift w-full rounded-xl border p-3 text-left transition-colors ${
                    selectedRole === role.id
                      ? 'border-[color:var(--color-primary-dark)] bg-[color:var(--color-primary-light)]'
                      : 'border-[color:var(--border)] hover:bg-[color:var(--bg-soft)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className={`text-sm font-semibold ${selectedRole === role.id ? 'text-[color:var(--color-primary-dark)]' : 'text-slate-900'}`}>
                      {role.label}
                    </p>
                    <span className="text-xs font-semibold text-[color:var(--color-primary-dark)]">
                      {userCounts[role.id] || 0} usuários &rsaquo;
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{role.description}</p>
                </button>
                )
              })}
            </div>
            {showCreateRoleForm ? (
              <div className="mt-3 space-y-2 rounded-xl border border-dashed border-[color:var(--color-primary-dark)] p-3">
                <input
                  className="input"
                  placeholder="Ex.: Observador Plus"
                  value={newRoleName}
                  onChange={(event) => setNewRoleName(event.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => createRoleMutation.mutate({ name: newRoleName })}
                    disabled={createRoleMutation.isPending || newRoleName.trim().length < 3}
                  >
                    {createRoleMutation.isPending ? 'Criando...' : 'Criar papel'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowCreateRoleForm(false)
                      setNewRoleName('')
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCreateRoleForm(true)}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[color:var(--color-primary-dark)] py-2 text-sm font-semibold text-[color:var(--color-primary-dark)] hover:bg-[color:var(--color-primary-light)]"
              >
                + Criar Novo Papel
              </button>
            )}
          </Card>
        </div>

        {/* Área principal */}
        <div className="space-y-4">
          {/* Matriz de permissões */}
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-heading font-semibold text-slate-900">Matriz de Permissões</h2>
                <p className="text-sm text-slate-500">
                  Configurando permissões globais para{' '}
                  <span className="font-semibold text-[color:var(--color-primary-dark)]">{selectedRoleMeta?.label}</span>
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:max-w-lg sm:flex-row sm:items-center">
                  <input
                    className="input"
                    value={editingRoleName}
                    disabled={!canRenameSelectedRole}
                    onChange={(event) => setEditingRoleName(event.target.value)}
                    placeholder="Nome do papel"
                  />
                  {canRenameSelectedRole ? (
                    <Button
                      size="sm"
                      onClick={() => renameRoleMutation.mutate({ roleId: selectedRole, name: editingRoleName })}
                      disabled={renameRoleMutation.isPending || editingRoleName.trim().length < 3}
                    >
                      {renameRoleMutation.isPending ? 'Salvando nome...' : 'Salvar nome'}
                    </Button>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {canRenameSelectedRole ? 'Papéis customizados podem ser renomeados aqui.' : 'Papéis padrão usam nomenclatura fixa.'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={handleReset}>Resetar</Button>
                <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Salvando...' : 'Salvar Alterações'}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--border)]">
                    <th className="pb-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Módulo</th>
                    {actionColumns.map((action) => (
                      <th key={action} className="pb-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {ACTION_LABELS[action] || action.toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--border)]">
                  {resourceEntries.map(([resourceId, actions]) => (
                    <tr key={resourceId}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{RESOURCE_META[resourceId]?.icon || '•'}</span>
                          <span className="font-semibold text-slate-900">{RESOURCE_META[resourceId]?.label || resourceId}</span>
                        </div>
                      </td>
                      {actionColumns.map((action) => {
                        const checked = (actions[action] || []).includes(selectedRole)
                        return (
                          <td key={action} className="py-3 text-center">
                            {action in actions ? (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggle(resourceId, action)}
                                className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)] cursor-pointer"
                                aria-label={`${RESOURCE_META[resourceId]?.label || resourceId} - ${ACTION_LABELS[action] || action}`}
                              />
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Ajustes detalhados */}
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-heading font-semibold text-slate-900">Ajustes Detalhados</h2>
                <p className="text-sm text-slate-500">Configurações específicas por contexto de recurso.</p>
              </div>
              <div className="flex gap-1 rounded-lg border border-[color:var(--border)] p-0.5">
                {['general', 'security', 'notifications'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDetailTab(tab)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      detailTab === tab ? 'bg-[color:var(--bg-elevated)] text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {detailTabLabels[tab]}
                  </button>
                ))}
              </div>
            </div>

            {detailTab === 'general' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="project-budget-limit" className="mb-1 block text-sm font-semibold text-slate-700">Limite de Gastos p/ Projeto</label>
                  <input id="project-budget-limit" type="text" className="input" defaultValue="R$ 10.000,00" />
                </div>
                <div>
                  <label htmlFor="invite-expiration-hours" className="mb-1 block text-sm font-semibold text-slate-700">Expiração de Convite</label>
                  <select
                    id="invite-expiration-hours"
                    className="input"
                    value={String(securityPrefs.invite_expiration_hours || 168)}
                    onChange={(event) => updateSecurityPreference('invite_expiration_hours', Number(event.target.value))}
                  >
                    <option value="24">24 horas</option>
                    <option value="48">48 horas</option>
                    <option value="168">7 dias</option>
                    <option value="720">30 dias</option>
                  </select>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Aprovação em Duas Etapas</p>
                    <p className="text-xs text-slate-500">Requer aprovação de outro Admin</p>
                  </div>
                  <div className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      aria-label="Aprovação em duas etapas"
                      checked={Boolean(securityPrefs.require_dual_approval)}
                      onChange={(event) => updateSecurityPreference('require_dual_approval', event.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Acesso à API Externo</p>
                    <p className="text-xs text-slate-500">Permite geração de tokens</p>
                  </div>
                  <div className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      aria-label="Acesso à API externo"
                      checked={Boolean(securityPrefs.external_api_enabled)}
                      onChange={(event) => updateSecurityPreference('external_api_enabled', event.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'security' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Autenticação de Dois Fatores</p>
                    <p className="text-xs text-slate-500">Exigir 2FA para todos os membros administrativos</p>
                  </div>
                  <div className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      aria-label="Autenticação de dois fatores"
                      checked={Boolean(securityPrefs.require_admin_2fa)}
                      onChange={(event) => updateSecurityPreference('require_admin_2fa', event.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Sessão com timeout</p>
                    <p className="text-xs text-slate-500">Encerrar sessão após inatividade</p>
                  </div>
                  <select
                    className="input max-w-[140px]"
                    value={String(securityPrefs.session_timeout_minutes || 60)}
                    onChange={(event) => updateSecurityPreference('session_timeout_minutes', Number(event.target.value))}
                  >
                    <option value="30">30 minutos</option>
                    <option value="60">1 hora</option>
                    <option value="240">4 horas</option>
                    <option value="480">8 horas</option>
                  </select>
                </div>
              </div>
            )}

            {detailTab === 'notifications' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Notificar por e-mail</p>
                    <p className="text-xs text-slate-500">Enviar alertas de permissão por e-mail</p>
                  </div>
                  <div className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" aria-label="Notificar por e-mail" defaultChecked className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Notificar admin em mudanças</p>
                    <p className="text-xs text-slate-500">Admin recebe alerta quando role é alterado</p>
                  </div>
                  <div className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" aria-label="Notificar admin em mudanças" defaultChecked className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
