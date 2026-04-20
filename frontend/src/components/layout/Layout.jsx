import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import { Avatar } from '../ui'
import * as notificationsApi from '../../api/notifications'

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

function SearchIcon({ className }) {
  return (
    <IconBase className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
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

const navItems = [
  { path: '/', label: 'Dashboard', icon: DashboardIcon },
  { path: '/tasks', label: 'Tasks', icon: TasksIcon },
  { path: '/boards', label: 'Board', icon: BoardIcon },
  { path: '/projects', label: 'Planning', icon: FolderIcon },
  { path: '/focus', label: 'Focus', icon: FocusIcon },
  { path: '/reports', label: 'Reports', icon: ReportsIcon },
  { path: '/settings', label: 'Settings', icon: SettingsIcon },
]

function isActivePath(currentPath, itemPath) {
  if (itemPath === '/boards') {
    return currentPath.startsWith('/boards') || currentPath.startsWith('/board/')
  }
  if (itemPath === '/') {
    return currentPath === '/'
  }
  return currentPath.startsWith(itemPath)
}

export default function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const { user, logout, workspaces, activeWorkspaceId, setActiveWorkspaceId } = useAuth()
  const { favorites, theme, toggleTheme, getWorkspaceBranding, preferences, setPreference } = useUI()
  const location = useLocation()
  const queryClient = useQueryClient()
  const notificationRef = useRef(null)
  const profileMenuRef = useRef(null)
  const sidebarHidden = preferences.hideSidebar === true
  const headerHidden = preferences.hideHeader === true

  const activeWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  )

  const workspaceBranding = getWorkspaceBranding(activeWorkspaceId)
  const brandName = workspaceBranding?.name || activeWorkspace?.name || 'TaskFlow'
  const brandColor = workspaceBranding?.primaryColor || '#0f766e'
  const brandLogo = workspaceBranding?.logoDataUrl
  const notificationsEnabled = preferences.notificationsEnabled !== false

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

  return (
    <div className="min-h-screen bg-transparent">
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo
      </a>

      <div className="flex min-h-screen">
        {!sidebarHidden ? (
          <aside
            className={`fixed inset-y-0 left-0 z-40 hidden border-r border-[color:var(--border)] bg-[color:var(--bg-elevated)]/90 backdrop-blur md:flex md:flex-col ${
              collapsed ? 'w-20' : 'w-64'
            }`}
          >
            <div className="flex h-16 items-center justify-between border-b border-[color:var(--border)] px-3">
              <Link to="/" className="flex min-w-0 items-center gap-2">
                {brandLogo ? (
                  <img src={brandLogo} alt="Logo" className="h-9 w-9 rounded-xl object-cover" />
                ) : (
                  <span
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
                    style={{ backgroundColor: brandColor }}
                  >
                    TF
                  </span>
                )}
                {!collapsed ? (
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

            <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4" aria-label="Navegação principal">
              {navItems.map((item) => {
                const active = isActivePath(location.pathname, item.path)
                const Icon = item.icon
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]'
                        : 'text-slate-600 hover:bg-[color:var(--bg-soft)] hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? item.label : null}
                  </Link>
                )
              })}

              {!collapsed ? (
                <div className="mt-5 border-t border-[color:var(--border)] pt-4">
                  <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Favorites</p>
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
            <header className="sticky top-0 z-30 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/80 backdrop-blur">
            <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm font-semibold text-slate-700 md:hidden"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                >
                  Menu
                </button>
                <div className="hidden min-w-0 md:block">
                  <p className="truncate text-sm font-semibold text-slate-900">{activeWorkspace?.name || 'Sem workspace'}</p>
                  <p className="text-xs text-slate-500">Produtividade orientada à execução</p>
                </div>
              </div>

              <div className="relative hidden min-w-0 flex-1 lg:block">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  className="input h-10 w-full rounded-full border-none bg-[color:var(--bg-elevated)] pl-9 pr-3 text-sm shadow-none"
                  placeholder="Pesquisar tarefas, projetos ou boards..."
                  aria-label="Pesquisar"
                />
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  className="hidden rounded-full border border-[color:var(--border)] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)] md:inline-flex"
                  onClick={() => setPreference('hideSidebar', true)}
                >
                  Ocultar menu
                </button>

                <button
                  type="button"
                  className="hidden rounded-full border border-[color:var(--border)] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)] md:inline-flex"
                  onClick={() => setPreference('hideHeader', true)}
                >
                  Ocultar topo
                </button>

                <select
                  className="input max-w-[12rem] py-2 text-sm"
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

                {notificationsEnabled ? (
                  <div className="relative" ref={notificationRef}>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-full border border-[color:var(--border)] px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      onClick={() => {
                        setProfileMenuOpen(false)
                        setNotificationsOpen((prev) => !prev)
                      }}
                    >
                      <BellIcon className="h-4 w-4" />
                      <span className="hidden sm:inline">Notificações</span>
                      {unreadCount > 0 ? (
                        <span className="rounded-full bg-[color:var(--color-primary-dark)] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                          {unreadCount}
                        </span>
                      ) : null}
                    </button>

                    {notificationsOpen ? (
                      <div className="absolute right-0 z-50 mt-2 w-[22rem] rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-3 shadow-xl">
                        <div className="mb-2 flex items-center justify-between">
                          <p className="text-sm font-semibold text-slate-900">Inbox</p>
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
                    className="inline-flex items-center gap-2 rounded-full border border-[color:var(--border)] px-2 py-1.5 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                    onClick={() => {
                      setNotificationsOpen(false)
                      setProfileMenuOpen((prev) => !prev)
                    }}
                    aria-label="Abrir menu do usuário"
                  >
                    <Avatar name={user?.name || 'Usuário'} size="sm" />
                    <span className="hidden max-w-[10rem] truncate sm:inline">{user?.name || 'Usuário'}</span>
                    <ChevronDownIcon className="h-4 w-4" />
                  </button>

                  {profileMenuOpen ? (
                    <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-2 shadow-xl">
                      <Link
                        to="/account?tab=profile"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        <UserIcon className="h-4 w-4" />
                        Minha conta
                      </Link>
                      <Link
                        to="/account?tab=security"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        <KeyIcon className="h-4 w-4" />
                        Alterar senha
                      </Link>
                      <Link
                        to="/settings"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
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
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
                      >
                        {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
                        {theme === 'dark' ? 'Ativar light mode' : 'Ativar dark mode'}
                      </button>
                      <div className="my-1 h-px bg-[color:var(--border)]" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false)
                          logout()
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <LogoutIcon className="h-4 w-4" />
                        Sair
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {mobileMenuOpen ? (
              <nav className="border-t border-[color:var(--border)] bg-[color:var(--bg-surface)] px-4 py-3 md:hidden" aria-label="Navegação mobile">
                <div className="grid grid-cols-2 gap-2">
                  {navItems.map((item) => {
                    const active = isActivePath(location.pathname, item.path)
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${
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

          {(sidebarHidden || headerHidden) ? (
            <div className="fixed right-4 top-4 z-[80] flex flex-wrap items-center gap-2">
              {sidebarHidden ? (
                <button
                  type="button"
                  onClick={() => setPreference('hideSidebar', false)}
                  className="rounded-full border border-[color:var(--border)] bg-[color:var(--bg-surface)]/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur hover:bg-[color:var(--bg-soft)]"
                >
                  Mostrar menu
                </button>
              ) : null}
              {headerHidden ? (
                <button
                  type="button"
                  onClick={() => setPreference('hideHeader', false)}
                  className="rounded-full border border-[color:var(--border)] bg-[color:var(--bg-surface)]/90 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur hover:bg-[color:var(--bg-soft)]"
                >
                  Mostrar topo
                </button>
              ) : null}
            </div>
          ) : null}

          <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
