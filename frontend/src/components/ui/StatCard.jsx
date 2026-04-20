import clsx from 'clsx'
import Card from './Card'

export default function StatCard({ label, value, hint, tone = 'default', className }) {
  const glowByTone = {
    default: 'bg-[color:var(--color-primary-light)]/40',
    info: 'bg-sky-200/55',
    warning: 'bg-amber-200/55',
    danger: 'bg-rose-200/55',
    success: 'bg-emerald-200/55',
  }

  return (
    <Card
      className={clsx(
        'relative overflow-hidden space-y-1.5',
        tone === 'info' && 'bg-sky-50/50',
        tone === 'warning' && 'bg-amber-50/50',
        tone === 'danger' && 'bg-rose-50/50',
        tone === 'success' && 'bg-emerald-50/50',
        className
      )}
    >
      <span
        className={clsx('pointer-events-none absolute -right-5 -top-5 h-16 w-16 rounded-full blur-xl', glowByTone[tone] || glowByTone.default)}
        aria-hidden="true"
      />
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="tabular-nums text-3xl font-heading font-bold text-slate-900">{value}</p>
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </Card>
  )
}
