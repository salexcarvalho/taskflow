import clsx from 'clsx'

function formatTime(seconds) {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

export default function TimerDisplay({ seconds = 0, running = false, className }) {
  return (
    <div
      className={clsx(
        'tabular-nums font-mono text-6xl font-bold text-slate-900 sm:text-7xl',
        running && 'animate-pulse',
        className
      )}
      aria-live="polite"
      aria-label={`Tempo decorrido: ${formatTime(seconds)}`}
    >
      {formatTime(seconds)}
    </div>
  )
}
