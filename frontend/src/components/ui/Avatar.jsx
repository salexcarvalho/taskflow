import clsx from 'clsx'
import { useEffect, useState } from 'react'

function resolveAvatarSrc(src) {
  if (!src) return ''

  const normalized = String(src).trim()
  if (!normalized) return ''

  if (/^(https?:|data:|blob:)/i.test(normalized)) {
    return normalized
  }

  if (!normalized.startsWith('/')) {
    return normalized
  }

  const apiBaseUrl = import.meta.env.VITE_API_URL || window.location.origin

  try {
    return new URL(normalized, new URL(apiBaseUrl, window.location.origin).origin).toString()
  } catch {
    return normalized
  }
}

function initialsFrom(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function Avatar({ name, size = 'md', src, className }) {
  const [imageFailed, setImageFailed] = useState(false)
  const resolvedSrc = resolveAvatarSrc(src)

  useEffect(() => {
    setImageFailed(false)
  }, [resolvedSrc])

  const showImage = Boolean(resolvedSrc && !imageFailed)

  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[color:var(--border)] bg-[color:var(--bg-soft)] font-semibold text-[color:var(--text-primary)]',
        size === 'sm' && 'h-7 w-7 text-xs',
        size === 'md' && 'h-9 w-9 text-sm',
        size === 'lg' && 'h-11 w-11 text-base',
        className
      )}
      aria-label={name ? `Avatar de ${name}` : 'Avatar de usuário'}
      title={name || 'Usuário'}
    >
      {showImage ? (
        <img
          src={resolvedSrc}
          alt={name ? `Avatar de ${name}` : 'Avatar de usuário'}
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        initialsFrom(name)
      )}
    </span>
  )
}
