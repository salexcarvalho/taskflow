import clsx from 'clsx'

function initialsFrom(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function Avatar({ name, size = 'md', className }) {
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-[color:var(--border)] bg-[color:var(--bg-soft)] font-semibold text-[color:var(--text-primary)]',
        size === 'sm' && 'h-7 w-7 text-xs',
        size === 'md' && 'h-9 w-9 text-sm',
        size === 'lg' && 'h-11 w-11 text-base',
        className
      )}
      aria-label={name ? `Avatar de ${name}` : 'Avatar de usuário'}
      title={name || 'Usuário'}
    >
      {initialsFrom(name)}
    </span>
  )
}
