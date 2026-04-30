import {
  BoardIcon,
  CreditCardIcon,
  DashboardIcon,
  DocumentIcon,
  FocusIcon,
  FolderIcon,
  PlansIcon,
  ReportsIcon,
  SettingsIcon,
  ShieldIcon,
  TasksIcon,
  UsersNavIcon,
} from './layoutIcons'

export const navGroups = [
  {
    label: null,
    items: [
      { path: '/dashboard', label: 'Painel', icon: DashboardIcon },
      { path: '/tasks', label: 'Tarefas', icon: TasksIcon },
      { path: '/boards', label: 'Quadros', icon: BoardIcon },
      { path: '/projects', label: 'Projetos', icon: FolderIcon },
      { path: '/clients', label: 'Clientes', icon: UsersNavIcon },
      { path: '/focus', label: 'Foco', icon: FocusIcon },
      { path: '/reports', label: 'Relatórios', icon: ReportsIcon },
    ],
  },
  {
    label: 'Administração',
    items: [
      { path: '/users', label: 'Usuários', icon: UsersNavIcon },
      { path: '/permissions', label: 'Permissões', icon: ShieldIcon },
      { path: '/billing', label: 'Financeiro', icon: CreditCardIcon },
      { path: '/admin/plans', label: 'Planos', icon: PlansIcon },
      { path: '/admin/content', label: 'Conteúdo', icon: DocumentIcon },
    ],
  },
  {
    label: 'Configurações',
    items: [
      { path: '/settings', label: 'Configurações', icon: SettingsIcon },
      { path: '/settings/logs-auditoria', label: 'Logs e Auditoria', icon: ShieldIcon },
    ],
  },
]

export const navItems = navGroups.flatMap((group) => group.items)

export const breadcrumbLabels = {
  dashboard: 'Painel',
  tasks: 'Tarefas',
  boards: 'Quadros',
  board: 'Quadro',
  projects: 'Projetos',
  clients: 'Clientes',
  focus: 'Foco',
  reports: 'Relatórios',
  settings: 'Configurações',
  users: 'Usuários',
  permissions: 'Permissões',
  billing: 'Financeiro',
  admin: 'Administração',
  plans: 'Planos',
  account: 'Minha conta',
  'logs-auditoria': 'Logs e Auditoria',
  content: 'Conteúdo',
}

export function isActivePath(currentPath, currentSearch, itemPath, itemTab) {
  if (itemTab) {
    if (currentPath !== itemPath) return false
    const params = new URLSearchParams(currentSearch || '')
    return params.get('tab') === itemTab
  }
  if (itemPath === '/boards') {
    return currentPath.startsWith('/boards') || currentPath.startsWith('/board/')
  }
  if (itemPath === '/') {
    return currentPath === '/'
  }
  return currentPath.startsWith(itemPath)
}