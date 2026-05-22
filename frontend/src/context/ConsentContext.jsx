import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  acceptAllConsent,
  hasValidConsent,
  isCategoryAllowed,
  readConsent,
  rejectAllConsent,
  writeConsent,
} from '../lib/consent'
import { initClarity, initGoogleAnalytics } from '../lib/tracking'

const CLARITY_ID = import.meta.env.VITE_CLARITY_PROJECT_ID || ''
const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID || ''

/** @type {import('react').Context<ConsentContextValue | null>} */
const ConsentContext = createContext(null)

/**
 * Activates tracking scripts for all consented categories.
 * Guards: isCategoryAllowed checks both the stored consent and Do Not Track.
 */
function activateTracking() {
  if (isCategoryAllowed('analytics')) {
    if (CLARITY_ID) initClarity(CLARITY_ID)
    if (GA_ID) initGoogleAnalytics(GA_ID)
  }
}

/**
 * @typedef {{ version: string, timestamp: number, expiry: number, categories: Record<string, boolean> }} ConsentRecord
 * @typedef {{
 *   consent: ConsentRecord | null,
 *   bannerVisible: boolean,
 *   acceptAll: () => void,
 *   rejectAll: () => void,
 *   updateConsent: (categories: Record<string, boolean>) => void,
 *   reopenConsent: () => void,
 * }} ConsentContextValue
 */

/**
 * Provides consent state and actions to the component tree.
 * Place this high in the tree (e.g. in main.jsx) so the banner is always available.
 */
export function ConsentProvider({ children }) {
  const [consent, setConsent] = useState(() => readConsent())
  const [bannerVisible, setBannerVisible] = useState(() => !hasValidConsent())

  // On mount, activate tracking if a valid consent already exists from a previous session.
  useEffect(() => {
    if (consent) {
      activateTracking()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const acceptAll = useCallback(() => {
    const next = acceptAllConsent()
    setConsent(next)
    setBannerVisible(false)
    activateTracking()
  }, [])

  const rejectAll = useCallback(() => {
    const next = rejectAllConsent()
    setConsent(next)
    setBannerVisible(false)
  }, [])

  const updateConsent = useCallback((categories) => {
    const next = writeConsent(categories)
    setConsent(next)
    setBannerVisible(false)
    activateTracking()
  }, [])

  const reopenConsent = useCallback(() => {
    setBannerVisible(true)
  }, [])

  return (
    <ConsentContext.Provider
      value={{ consent, bannerVisible, acceptAll, rejectAll, updateConsent, reopenConsent }}
    >
      {children}
    </ConsentContext.Provider>
  )
}

/**
 * @returns {ConsentContextValue}
 */
export function useConsent() {
  const ctx = useContext(ConsentContext)
  if (!ctx) throw new Error('useConsent must be used inside <ConsentProvider>')
  return ctx
}
