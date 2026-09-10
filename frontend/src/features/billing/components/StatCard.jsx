export default function StatCard({ label, value, delta }) {
  const positive = delta && !delta.startsWith('-')
  return (
    <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{value}</p>
      {delta ? (
        <p className={`mt-0.5 text-xs font-semibold ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>{delta}</p>
      ) : null}
    </div>
  )
}