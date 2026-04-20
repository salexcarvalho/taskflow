import clsx from 'clsx'

export default function Badge({ tone = 'default', className, children }) {
  return (
    <span
      className={clsx(
        'badge',
        tone === 'default' && 'tone-default',
        tone === 'success' && 'tone-success',
        tone === 'warning' && 'tone-warning',
        tone === 'danger' && 'tone-danger',
        tone === 'info' && 'tone-info',
        className
      )}
    >
      {children}
    </span>
  )
}
