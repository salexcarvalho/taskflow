import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as rbacApi from '../api/rbac'
import * as workspacesApi from '../api/workspaces'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui'
import { parseSecurityPreferences, serializeSecurityPreferences } from '../lib/securityPreferences'
import DetailedSettingsCard from '../features/permissions/components/DetailedSettingsCard'
import PermissionMatrixCard from '../features/permissions/components/PermissionMatrixCard'
import RolePanel from '../features/permissions/components/RolePanel'
import {
  ACTION_ORDER,
  BUILTIN_ROLE_IDS,
  DEFAULT_PERMISSION_MATRIX,
  ROLES,
  clonePermissionMatrix,
  getRoleMeta,
} from '../features/permissions/constants/permissionsConfig'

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

  const roleLabels = rbacMatrix?.role_labels || Object.fromEntries(ROLES.map((role) => [role.id, role.label]))
  const availableRoles = (rbacMatrix?.roles || ROLES.map((role) => role.id)).filter(
    (role) => !['super_admin', 'owner'].includes(role),
  )
  const isSuperAdmin = rbacMe?.platform_role === 'super_admin'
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
  const userCounts = workspaceMembers.reduce((acc, member) => {
    if (!member?.role || member.status !== 'active') return acc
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
        <div className="space-y-3">
          <RolePanel
            availableRoles={availableRoles}
            createRoleMutation={createRoleMutation}
            handleRoleChange={handleRoleChange}
            newRoleName={newRoleName}
            roleLabels={roleLabels}
            selectedRole={selectedRole}
            setNewRoleName={setNewRoleName}
            setShowCreateRoleForm={setShowCreateRoleForm}
            showCreateRoleForm={showCreateRoleForm}
            userCounts={userCounts}
          />
        </div>

        <div className="space-y-4">
          <PermissionMatrixCard
            actionColumns={actionColumns}
            canRenameSelectedRole={canRenameSelectedRole}
            editingRoleName={editingRoleName}
            handleReset={handleReset}
            renameRoleMutation={renameRoleMutation}
            resourceEntries={resourceEntries}
            saveMutation={saveMutation}
            selectedRole={selectedRole}
            selectedRoleMeta={selectedRoleMeta}
            setEditingRoleName={setEditingRoleName}
            toggle={toggle}
          />

          {isSuperAdmin ? (
            <DetailedSettingsCard
              detailTab={detailTab}
              securityPrefs={securityPrefs}
              setDetailTab={setDetailTab}
              updateSecurityPreference={updateSecurityPreference}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}