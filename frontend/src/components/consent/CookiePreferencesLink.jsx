import { useConsent } from '../../context/ConsentContext'

/**
 * Renders a button-link that reopens the consent settings banner.
 * Use in any footer or settings area.
 * @param {{ className?: string, style?: object }} props
 */
export default function CookiePreferencesLink({ className = '', style, iconOnly = false }) {
  const { reopenConsent } = useConsent()
  return (
    <button
      type="button"
      onClick={reopenConsent}
      className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current ${iconOnly ? '' : 'hover:underline'} ${className}`}
      style={style}
      aria-label="Abrir preferências de cookies"
      title="Preferências de Cookies"
    >
      {!iconOnly && <span>Preferências de Cookies</span>}
    </button>
  )
}
