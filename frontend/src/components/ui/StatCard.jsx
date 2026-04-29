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
        'relative overflow-hidden space-y-2 border-[color:var(--border)]/85',
        tone === 'info' && 'bg-sky-50/65',
        tone === 'warning' && 'bg-amber-50/65',
        tone === 'danger' && 'bg-rose-50/65',
        tone === 'success' && 'bg-emerald-50/65',
        className
      )}
    >
      <span
        className={clsx('pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl', glowByTone[tone] || glowByTone.default)}
        aria-hidden="true"
      />
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--text-muted)]">{label}</p>
      <p className="tabular-nums text-4xl font-heading font-bold leading-none text-[color:var(--text-primary)]">{value}</p>
      {hint ? <p className="text-xs font-medium text-[color:var(--text-muted)]">{hint}</p> : null}
    </Card>
  )
}
