import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { Avatar } from '../ui'
import SupportWidget from '../ui/SupportWidget'
import TaskFlowIcon from '../ui/TaskFlowIcon'
import * as notificationsApi from '../../api/notifications'

function isInQuietHours(start, end) {
  if (!start || !end) return false
  const now = new Date()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const startMinutes = sh * 60 + sm
  const endMinutes = eh * 60 + em
  if (startMinutes <= endMinutes) {
    return nowMinutes >= startMinutes && nowMinutes < endMinutes
  }
  // overnight range (e.g. 22:00 – 07:00)
  return nowMinutes >= startMinutes || nowMinutes < endMinutes
}

function IconBase({ className = 'h-4 w-4', children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function DashboardIcon({ className }) {
  return (
    <IconBase className={className}>
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="4" />
      <rect x="14" y="10" width="7" height="11" />
      <rect x="3" y="13" width="7" height="8" />
    </IconBase>
  )
}

function TasksIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M9 6h12" />
      <path d="M9 12h12" />
      <path d="M9 18h12" />
      <path d="M3 6h.01" />
      <path d="M3 12h.01" />
      <path d="M3 18h.01" />
    </IconBase>
  )
}

function BoardIcon({ className }) {
  return (
    <IconBase className={className}>
      <rect x="3" y="4" width="5" height="16" />
      <rect x="10" y="8" width="5" height="12" />
      <rect x="17" y="6" width="4" height="14" />
    </IconBase>
  )
}

function FolderIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M3 7h5l2 2h11v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
      <path d="M3 7V5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2" />
    </IconBase>
  )
}

function FocusIcon({ className }) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
    </IconBase>
  )
}

function ReportsIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20v-3" />
    </IconBase>
  )
}

function CreditCardIcon({ className }) {
  return (
    <IconBase className={className}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 10h19" />
      <path d="M6 15h4" />
    </IconBase>
  )
}

function SettingsIcon({ className }) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1 1 0 0 0 .2 1.1l.1.1a1 1 0 0 1 0 1.4l-1 1a1 1 0 0 1-1.4 0l-.1-.1a1 1 0 0 0-1.1-.2 1 1 0 0 0-.6.9V20a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-.2a1 1 0 0 0-.6-.9 1 1 0 0 0-1.1.2l-.1.1a1 1 0 0 1-1.4 0l-1-1a1 1 0 0 1 0-1.4l.1-.1a1 1 0 0 0 .2-1.1 1 1 0 0 0-.9-.6H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1h.2a1 1 0 0 0 .9-.6 1 1 0 0 0-.2-1.1l-.1-.1a1 1 0 0 1 0-1.4l1-1a1 1 0 0 1 1.4 0l.1.1a1 1 0 0 0 1.1.2 1 1 0 0 0 .6-.9V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v.2a1 1 0 0 0 .6.9 1 1 0 0 0 1.1-.2l.1-.1a1 1 0 0 1 1.4 0l1 1a1 1 0 0 1 0 1.4l-.1.1a1 1 0 0 0-.2 1.1 1 1 0 0 0 .9.6H20a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-.2a1 1 0 0 0-.9.6Z" />
    </IconBase>
  )
}

function BellIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2a2 2 0 0 1-.6 1.4L4 17h5" />
      <path d="M9 17a3 3 0 0 0 6 0" />
    </IconBase>
  )
}

function SunIcon({ className }) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.9 4.9 1.4 1.4" />
      <path d="m17.7 17.7 1.4 1.4" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m4.9 19.1 1.4-1.4" />
      <path d="m17.7 6.3 1.4-1.4" />
    </IconBase>
  )
}

function MoonIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 1 0 9.8 9.8Z" />
    </IconBase>
  )
}

function UserIcon({ className }) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </IconBase>
  )
}

function KeyIcon({ className }) {
  return (
    <IconBase className={className}>
      <circle cx="8" cy="12" r="3" />
      <path d="M11 12h10" />
      <path d="M18 12v3" />
      <path d="M15 12v2" />
    </IconBase>
  )
}

function LogoutIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </IconBase>
  )
}

function ChevronDownIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="m6 9 6 6 6-6" />
    </IconBase>
  )
}

function UsersNavIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </IconBase>
  )
}

function ShieldIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </IconBase>
  )
}

function PlansIcon({ className }) {
  return (
    <IconBase className={className}>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8" />
      <path d="M12 17v4" />
    </IconBase>
  )
}

function DocumentIcon({ className }) {
  return (
    <IconBase className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <path d="M9 13h6M9 17h4" />
    </IconBase>
  )
}

const navGroups = [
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

// flat list for mobile menu
const navItems = navGroups.flatMap((g) => g.items)

function isActivePath(currentPath, currentSearch, itemPath, itemTab) {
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

const breadcrumbLabels = {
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

function Breadcrumbs({ pathname, className = '' }) {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return null
  const crumbs = parts.map((part, index) => ({
    key: `${part}:${index}`,
    label: breadcrumbLabels[part] || part,
    to: `/${parts.slice(0, index + 1).join('/')}`,
  }))
  return (
    <nav aria-label="Breadcrumbs" className={`mb-4 flex flex-wrap items-center gap-1 text-sm text-[color:var(--text-muted)] ${className}`.trim()}>
      <Link to="/dashboard" className="font-semibold hover:text-[color:var(--text-secondary)]">Início</Link>
      {crumbs.map((crumb, index) => (
        <span key={crumb.key} className="inline-flex items-center gap-1">
          <span aria-hidden="true">/</span>
          {index === crumbs.length - 1 ? (
            <span className="font-semibold text-[color:var(--text-secondary)]">{crumb.label}</span>
          ) : (
            <Link to={crumb.to} className="font-semibold hover:text-[color:var(--text-secondary)]">{crumb.label}</Link>
          )}
        </span>
      ))}
    </nav>
  )
}

export default function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const { user, logout, workspaces, activeWorkspaceId, setActiveWorkspaceId, bootstrap, requiresBootstrapOnboarding } = useAuth()
  const { favorites, preferences, theme, toggleTheme, getWorkspaceBranding, getWorkspaceLogo } = useUI()
  const location = useLocation()
  const queryClient = useQueryClient()
  const notificationRef = useRef(null)
  const profileMenuRef = useRef(null)
  const focusCleanMode = useMemo(() => {
    if (!location.pathname.startsWith('/focus')) return false
    const params = new URLSearchParams(location.search || '')
    return params.get('clean') === '1'
  }, [location.pathname, location.search])

  const focusHideSidebar = useMemo(() => {
    if (!location.pathname.startsWith('/focus')) return false
    const params = new URLSearchParams(location.search || '')
    return params.get('hideSidebar') === '1'
  }, [location.pathname, location.search])

  const sidebarHidden = focusCleanMode || focusHideSidebar
  const headerHidden = focusCleanMode

  const activeWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  )

  const workspaceBranding = getWorkspaceBranding(activeWorkspaceId)
  const systemName = workspaceBranding?.systemName || 'TaskFlow'
  const brandName = workspaceBranding?.systemName || workspaceBranding?.name || activeWorkspace?.name || systemName
  const brandColor = workspaceBranding?.primaryColor || '#0f766e'
  const brandLogo = getWorkspaceLogo(activeWorkspaceId, theme)

  const { data: notifPrefs } = useQuery({
    queryKey: ['notifications', 'prefs', activeWorkspaceId],
    queryFn: () => notificationsApi.getNotificationPreferences(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 60000,
  })

  const inQuietHours = useMemo(
    () => isInQuietHours(notifPrefs?.quiet_hours_start, notifPrefs?.quiet_hours_end),
    [notifPrefs?.quiet_hours_start, notifPrefs?.quiet_hours_end]
  )

  const notificationsEnabled = preferences.notificationsEnabled !== false && !inQuietHours

  const { data: notificationsData } = useQuery({
    queryKey: ['notifications', 'header', activeWorkspaceId],
    queryFn: () => notificationsApi.getNotifications(activeWorkspaceId, { limit: 8 }),
    enabled: Boolean(activeWorkspaceId && notificationsEnabled),
    refetchInterval: 30000,
  })

  const markReadMutation = useMutation({
    mutationFn: (notificationId) => notificationsApi.markNotificationRead(notificationId, activeWorkspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'header', activeWorkspaceId] })
    },
  })

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllNotificationsRead(activeWorkspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'header', activeWorkspaceId] })
    },
  })

  const notifications = notificationsData?.items || []
  const unreadCount = notificationsData?.unread_count || 0

  useEffect(() => {
    function handleClickOutside(event) {
      if (!notificationRef.current?.contains(event.target)) {
        setNotificationsOpen(false)
      }
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setMobileMenuOpen(false)
    setNotificationsOpen(false)
    setProfileMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!headerHidden) return
    setMobileMenuOpen(false)
    setNotificationsOpen(false)
    setProfileMenuOpen(false)
  }, [headerHidden])

  const contentPaddingClass = sidebarHidden ? '' : (collapsed ? 'md:pl-20' : 'md:pl-64')
  const focusExpanded = focusCleanMode || focusHideSidebar
  const mainClass = focusExpanded
    ? 'w-full flex-1 px-3 py-3 sm:px-6 sm:py-6'
    : 'mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8'

  return (
    <div className="min-h-screen bg-transparent">
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo
      </a>

      <div className="flex min-h-screen">
        {!sidebarHidden ? (
          <aside
            className={`fixed inset-y-0 left-0 z-40 hidden border-r border-[color:var(--border)] bg-[color:var(--bg-surface)]/78 shadow-[0_24px_48px_-34px_rgba(10,28,28,0.72)] backdrop-blur-xl md:flex md:flex-col ${
              collapsed ? 'w-20' : 'w-64'
            }`}
          >
            <div className="flex h-16 items-center justify-between border-b border-[color:var(--border)] px-3">
              <Link to="/dashboard" className="flex min-w-0 items-center gap-2">
                {brandLogo ? (
                  <img src={brandLogo} alt="Logo" className="h-14 rounded-lg object-contain" />
                ) : (
                  <TaskFlowIcon size={36} />
                )}
                {!collapsed && !brandLogo ? (
                  <span className="truncate font-heading text-sm font-semibold text-slate-900">{brandName}</span>
                ) : null}
              </Link>
              <button
                type="button"
                className="rounded-full border border-[color:var(--border)] px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-[color:var(--bg-soft)]"
                onClick={() => setCollapsed((prev) => !prev)}
                aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              >
                {collapsed ? '→' : '←'}
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Navegação principal">
              {!collapsed ? (
                <div className="mb-3 rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-2">
                  <label className="mb-1 block px-1 text-[10px] font-bold uppercase tracking-widest text-slate-500" htmlFor="sidebar-workspace">
                    Workspace
                  </label>
                  <select
                    id="sidebar-workspace"
                    className="input h-9 w-full rounded-lg py-1 text-sm"
                    value={activeWorkspaceId || ''}
                    onChange={(event) => {
                      const value = event.target.value
                      setActiveWorkspaceId(value ? Number(value) : null)
                    }}
                    aria-label="Workspace ativo"
                  >
                    {workspaces.map((workspace) => (
                      <option key={workspace.id} value={workspace.id}>
                        {workspace.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {navGroups.map((group, gi) => (
                <div key={gi} className={gi > 0 ? 'mt-4 border-t border-[color:var(--border)] pt-3' : ''}>
                  {group.label && !collapsed ? (
                    <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      {group.label}
                    </p>
                  ) : null}
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = isActivePath(location.pathname, location.search, item.path, undefined)
                      const Icon = item.icon
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          aria-current={active ? 'page' : undefined}
                          className={`interactive-lift flex min-h-[2.75rem] items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                            active
                              ? 'border border-[color:var(--color-primary)]/35 bg-[color:var(--color-primary-light)]/72 text-[color:var(--color-primary-dark)] shadow-[0_14px_28px_-22px_rgba(12,93,89,0.64)]'
                              : 'border border-transparent text-slate-600 hover:border-[color:var(--border)] hover:bg-[color:var(--bg-soft)] hover:text-slate-900'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {!collapsed ? item.label : null}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              ))}

              {!collapsed ? (
                <div className="mt-5 border-t border-[color:var(--border)] pt-4">
                  <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Favoritos</p>
                  <div className="space-y-1">
                    {favorites.length === 0 ? (
                      <p className="px-2 text-xs text-slate-400">Nenhum favorito ainda.</p>
                    ) : (
                      favorites.slice(0, 6).map((item) => (
                        <Link
                          key={`${item.type}:${item.id}`}
                          to={item.path || '/'}
                          className="block truncate rounded-lg px-2 py-1.5 text-sm text-slate-600 hover:bg-[color:var(--bg-soft)] hover:text-slate-900"
                        >
                          {item.label}
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </nav>
          </aside>
        ) : null}

        <div className={`flex min-h-screen flex-1 flex-col ${contentPaddingClass}`}>
          {!headerHidden ? (
            <header className="sticky top-0 z-30 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/76 backdrop-blur-xl">
            <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm font-semibold text-slate-700 md:hidden"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                >
                  Menu
                </button>
                {!focusCleanMode ? (
                  <div className="min-w-0 overflow-hidden">
                    <Breadcrumbs pathname={location.pathname} className="mb-0 whitespace-nowrap" />
                  </div>
                ) : null}
              </div>

              <div className="relative hidden w-full max-w-xs flex-none lg:block">
                <input
                  type="search"
                  className="input h-10 w-full rounded-xl border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-3 text-sm shadow-none"
                  placeholder="Pesquisar tarefas, projetos..."
                  aria-label="Pesquisar"
                />
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {inQuietHours ? (
                  <div className="relative" title="Horário de silêncio ativo">
                    <button
                      type="button"
                      className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400"
                      aria-label="Notificações silenciadas"
                      disabled
                    >
                      <MoonIcon className="h-5 w-5" />
                    </button>
                  </div>
                ) : notificationsEnabled ? (
                  <div className="relative" ref={notificationRef}>
                    <button
                      type="button"
                      className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-[color:var(--bg-soft)] hover:text-slate-900"
                      onClick={() => {
                        setProfileMenuOpen(false)
                        setNotificationsOpen((prev) => !prev)
                      }}
                      aria-label="Notificações"
                    >
                      <BellIcon className="h-5 w-5" />
                      {unreadCount > 0 ? (
                        <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[color:var(--color-danger)] text-[10px] font-bold text-white">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      ) : null}
                    </button>

                    {notificationsOpen ? (
                      <div className="dialog-panel absolute right-0 z-50 mt-2 w-[22rem] p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <p className="text-sm font-semibold text-slate-900">Notificações</p>
                          <button
                            type="button"
                            className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                            onClick={() => markAllReadMutation.mutate()}
                            disabled={markAllReadMutation.isPending || unreadCount === 0}
                          >
                            Marcar todas como lidas
                          </button>
                        </div>

                        <div className="max-h-80 space-y-2 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                              Nenhuma notificação neste workspace.
                            </p>
                          ) : (
                            notifications.map((item) => (
                              <article
                                key={item.id}
                                className={`rounded-lg border px-3 py-2 ${
                                  item.is_read ? 'border-slate-200 bg-white' : 'border-cyan-200 bg-cyan-50'
                                }`}
                              >
                                <div className="mb-1 flex items-start justify-between gap-2">
                                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                                  {item.is_read ? null : (
                                    <button
                                      type="button"
                                      className="text-[11px] font-semibold text-cyan-700 hover:text-cyan-800"
                                      onClick={() => markReadMutation.mutate(item.id)}
                                      disabled={markReadMutation.isPending}
                                    >
                                      Marcar lida
                                    </button>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600">{item.message}</p>
                                <p className="mt-1 text-[11px] text-slate-500">
                                  {new Date(item.created_at).toLocaleString('pt-BR')}
                                </p>
                              </article>
                            ))
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="relative" ref={profileMenuRef}>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--border)] px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                    onClick={() => {
                      setNotificationsOpen(false)
                      setProfileMenuOpen((prev) => !prev)
                    }}
                    aria-label="Abrir menu do usuário"
                  >
                    <Avatar name={user?.name || 'Usuário'} size="sm" />
                    <span className="hidden max-w-[10rem] truncate sm:inline">{user?.name || 'Usuário'}</span>
                    <ChevronDownIcon className="h-3.5 w-3.5" />
                  </button>

                  {profileMenuOpen ? (
                    <div className="dialog-panel absolute right-0 z-50 mt-2 w-60 p-1.5">
                      <Link
                        to="/account?tab=profile"
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        <UserIcon className="h-4 w-4" />
                        Minha conta
                      </Link>
                      <Link
                        to="/account?tab=security"
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        <KeyIcon className="h-4 w-4" />
                        Alterar senha
                      </Link>
                      <Link
                        to="/settings"
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        <SettingsIcon className="h-4 w-4" />
                        Configurações
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          toggleTheme()
                          setProfileMenuOpen(false)
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
                        {theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
                      </button>
                      <div className="my-1 h-px bg-[color:var(--border)]" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false)
                          logout()
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <LogoutIcon className="h-4 w-4" />
                        Sair
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {requiresBootstrapOnboarding ? (
              <div className="border-t border-amber-200 bg-amber-50/90">
                <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2 text-sm sm:px-6 lg:px-8">
                  <p className="text-amber-900">
                    Primeiro acesso pendente. Finalize a configuração inicial do workspace antes de continuar.
                  </p>
                  <Link to="/onboarding/plans?new=1&source=bootstrap" className="font-semibold text-amber-900 hover:underline">
                    Abrir onboarding
                  </Link>
                </div>
              </div>
            ) : null}

            {bootstrap?.is_seeded_admin && !bootstrap?.has_active_workspace ? (
              <div className="border-t border-rose-200 bg-rose-50/90">
                <div className="mx-auto w-full max-w-7xl px-4 py-2 text-sm text-rose-700 sm:px-6 lg:px-8">
                  Usuário seed sem workspace ativo. Revise o bootstrap da API antes de usar telas dependentes de tenant.
                </div>
              </div>
            ) : null}

            {mobileMenuOpen ? (
              <nav className="border-t border-[color:var(--border)] bg-[color:var(--bg-surface)] px-4 py-3 md:hidden" aria-label="Navegação mobile">
                <select
                  className="input mb-3 h-10 w-full rounded-xl py-2 text-sm"
                  value={activeWorkspaceId || ''}
                  onChange={(event) => {
                    const value = event.target.value
                    setActiveWorkspaceId(value ? Number(value) : null)
                  }}
                  aria-label="Workspace ativo"
                >
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  {navItems.map((item) => {
                    const active = isActivePath(location.pathname, location.search, item.path, item.tab)
                    const Icon = item.icon
                    const target = item.tab ? `${item.path}?tab=${item.tab}` : item.path
                    return (
                      <Link
                        key={`${item.path}:${item.tab || 'root'}`}
                        to={target}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
                          active
                            ? 'border-[color:var(--color-primary-dark)] bg-[color:var(--color-primary-dark)] text-white'
                            : 'border-[color:var(--border)] bg-[color:var(--bg-surface)] text-slate-700'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    )
                  })}
                </div>
              </nav>
            ) : null}
            </header>
          ) : null}

          <main id="main-content" className={mainClass}>
            {children}
          </main>
        </div>
      </div>
      {!focusCleanMode && <SupportWidget />}
    </div>
  )
}
