import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import CookiePreferencesLink from '../consent/CookiePreferencesLink'
import { filterNavGroupsByPermission, isActivePath, navGroups } from './layoutNavigation'

export default function Sidebar({
  activeWorkspaceId,
  brandLogo,
  brandName,
  collapsed,
  favorites,
  location,
  setActiveWorkspaceId,
  systemName,
  workspaces,
}) {
  const { can, platformRole } = useAuth()
  const visibleNavGroups = filterNavGroupsByPermission(navGroups, {
    can,
    isPlatformAdmin: platformRole === 'super_admin',
  })

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 hidden border-r border-[color:var(--border)] bg-[color:var(--bg-surface)]/78 shadow-[0_24px_48px_-34px_rgba(10,28,28,0.72)] backdrop-blur-xl md:flex md:flex-col ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      <div className="flex h-16 items-center justify-between px-3 mt-2">
        <Link to="/dashboard" className="flex min-w-0 items-center gap-2">
          {brandLogo ? (
            <img src={brandLogo} alt={systemName} className="ml-3 max-w-[11rem] rounded-lg object-contain" />
          ) : (
            !collapsed ? <span className="block truncate font-heading text-sm font-semibold text-slate-900">{brandName}</span> : null
          )}
        </Link>
        {/* <button
          type="button"
          className="rounded-full border border-[color:var(--border)] px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-[color:var(--bg-soft)]"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
        >
          {collapsed ? '>' : '<'}
        </button> */}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Navegação principal">
        {visibleNavGroups.map((group, groupIndex) => (
          <div key={groupIndex} className={groupIndex > 0 ? 'mt-4 border-t border-[color:var(--border)] pt-3' : ''}>
            {group.label && !collapsed ? (
              <p className="mb-1.5 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.label}
              </p>
            ) : null}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActivePath(location.pathname, location.search, item.path)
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
          <select
              id="sidebar-workspace"
              className="input h-9 w-full rounded-lg py-1 text-sm mt-2"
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
        ) : null}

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

      <div className="border-t border-[color:var(--border)] px-4 py-3">
        <CookiePreferencesLink
          iconOnly={collapsed}
          className={`text-xs text-slate-400 hover:text-slate-600 ${collapsed ? 'mx-auto flex justify-center text-base' : ''}`}
        />
      </div>
    </aside>
  )
}
