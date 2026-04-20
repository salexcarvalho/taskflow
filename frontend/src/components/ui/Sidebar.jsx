import { Link } from 'react-router-dom'

export default function Sidebar({ items = [], activePath = '/' }) {
  return (
    <nav className="space-y-1" aria-label="Sidebar navigation">
      {items.map((item) => {
        const active = activePath === item.path || (item.path !== '/' && activePath.startsWith(item.path))
        return (
          <Link
            key={item.path}
            to={item.path}
            className={`block rounded-lg px-3 py-2 text-sm font-semibold ${
              active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
