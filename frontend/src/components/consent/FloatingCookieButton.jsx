import { useConsent } from '../../context/ConsentContext'

/**
 * FAB flutuante para reabrir preferências de cookies.
 * Visível apenas depois que o banner foi dispensado.
 */
export default function FloatingCookieButton() {
  const { bannerVisible, reopenConsent } = useConsent()

  if (bannerVisible) return null

  return (
    <button
      type="button"
      onClick={reopenConsent}
      aria-label="Abrir preferências de cookies"
      title="Preferências de Cookies"
      className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-transform hover:scale-110 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 active:scale-95"
    >
      {/* bi bi-cookie */}
      <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M6 7.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m4.5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3m-.5 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0"/>
        <path d="M8 0a7.5 7.5 0 1 0 7.5 7.5A1 1 0 0 0 14 6a1 1 0 0 0-1-1 1 1 0 0 0-1-1 1 1 0 0 0-1-1 1 1 0 0 0-1-1A1 1 0 0 0 8 0m0 1a6.5 6.5 0 1 1 0 13A6.5 6.5 0 0 1 8 1"/>
      </svg>
    </button>
  )
}
