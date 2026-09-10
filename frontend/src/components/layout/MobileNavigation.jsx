import { Link } from 'react-router-dom'
import { isActivePath, navItems } from './layoutNavigation'

export default function MobileNavigation({ activeWorkspaceId, location, setActiveWorkspaceId, setMobileMenuOpen, workspaces }) {
  return (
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
  )
}