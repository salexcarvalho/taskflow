import { Link } from 'react-router-dom'
import { breadcrumbLabels } from './layoutNavigation'

export default function Breadcrumbs({ pathname, className = '' }) {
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