export const ROLES = [
  { id: 'admin', label: 'Administrador', description: 'Administra o próprio workspace' },
  { id: 'manager', label: 'Gestor', description: 'Gestão de equipes e projetos' },
  { id: 'member', label: 'Membro', description: 'Criação e edição de conteúdo' },
  { id: 'guest', label: 'Convidado', description: 'Acesso apenas para leitura' },
]

export const BUILTIN_ROLE_IDS = new Set(ROLES.map((role) => role.id))

export const RESOURCE_META = {
  board: { label: 'Quadros' },
  task: { label: 'Tarefas' },
  plan: { label: 'Planos' },
  client: { label: 'Clientes' },
  focus: { label: 'Foco' },
  billing: { label: 'Financeiro' },
  workspace_members: { label: 'Equipe' },
  audit: { label: 'Auditoria' },
  notification: { label: 'Notificações' },
  rbac: { label: 'RBAC' },
}

export const ACTION_ORDER = ['read', 'create', 'write', 'write_any', 'delete', 'invite', 'manage', 'use']

export const ACTION_LABELS = {
  read: 'VER',
  create: 'CRIAR',
  write: 'EDITAR',
  write_any: 'EDITAR TODOS',
  delete: 'EXCLUIR',
  invite: 'CONVIDAR',
  manage: 'GERENCIAR',
  use: 'USAR',
}

export const DEFAULT_PERMISSION_MATRIX = {
  board: { read: ['admin', 'manager', 'member', 'guest'], create: ['admin', 'manager'], write: ['admin', 'manager'], delete: ['admin', 'manager'] },
  task: { read: ['admin', 'manager', 'member', 'guest'], create: ['admin', 'manager', 'member'], write_any: ['admin', 'manager'], delete: ['admin', 'manager'] },
  plan: { read: ['admin', 'manager', 'member', 'guest'], create: ['admin', 'manager'], write: ['admin', 'manager'], delete: ['admin', 'manager'] },
  client: { read: ['admin', 'manager', 'member', 'guest'], create: ['admin', 'manager', 'member'], write: ['admin', 'manager', 'member'], delete: ['admin', 'manager'] },
  focus: { use: ['admin', 'manager', 'member', 'guest'] },
  billing: { manage: ['admin'] },
  workspace_members: { read: ['admin', 'manager'], invite: ['admin', 'manager'], manage: ['admin'] },
  audit: { read: ['admin', 'manager'] },
  notification: { read: ['admin', 'manager', 'member', 'guest'], write: ['admin', 'manager', 'member', 'guest'] },
  rbac: { read: ['admin', 'manager', 'member', 'guest'] },
}

export const DETAIL_TAB_LABELS = {
  general: 'Geral',
  security: 'Segurança',
  notifications: 'Notificações',
}

export function clonePermissionMatrix(matrix) {
  return Object.fromEntries(
    Object.entries(matrix).map(([resource, actions]) => [
      resource,
      Object.fromEntries(
        Object.entries(actions).map(([action, allowedRoles]) => [action, [...allowedRoles]]),
      ),
    ]),
  )
}

export function getRoleMeta(roleId, roleLabels = {}) {
  const builtinRole = ROLES.find((role) => role.id === roleId)
  if (builtinRole) return builtinRole

  return {
    id: roleId,
    label: roleLabels[roleId] || roleId,
    description: 'Papel customizado do workspace.',
  }
}