import { TEAM_STAT_CARDS } from '../constants/usersDisplay'

export default function TeamStats({ stats }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {TEAM_STAT_CARDS.map((stat) => (
        <div key={stat.label} className={`flex items-center gap-4 rounded-xl border px-5 py-4 ${stat.accent ? 'border-[color:var(--color-primary-dark)]/30 bg-[color:var(--color-primary-light)]' : 'border-[color:var(--border)] bg-[color:var(--bg-surface)]'}`}>
          <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${stat.accent ? 'bg-[color:var(--color-primary-dark)] text-white' : 'bg-[color:var(--bg-elevated)] text-slate-500'}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
              <path d={stat.icon} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className={`mt-0.5 text-3xl font-heading font-bold ${stat.accent ? 'text-[color:var(--color-primary-dark)]' : 'text-slate-900'}`}>{stats[stat.key]}</p>
          </div>
        </div>
      ))}
    </div>
  )
}