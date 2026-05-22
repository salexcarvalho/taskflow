/**
 * Consent Management — LGPD compliance layer
 *
 * Storage key : tf_consent_v1
 * Expiration  : CONSENT_EXPIRY_DAYS (default 365 days)
 * Categories  : necessary (always on) | analytics (opt-in)
 *
 * Do Not Track: When navigator.doNotTrack === '1', analytics category
 * is treated as rejected even if the user previously accepted it.
 *
 * Adding future tracking scripts:
 *   1. Add the category key to CONSENT_CATEGORIES below.
 *   2. In tracking.js, gate the new script with isCategoryAllowed('<category>').
 *   3. No changes required here.
 */

export const STORAGE_KEY = 'tf_consent_v1'
export const CONSENT_VERSION = '1'
export const CONSENT_EXPIRY_DAYS = 365

export const CONSENT_CATEGORIES = /** @type {const} */ ({
  necessary: {
    label: 'Necessários',
    description: 'Essenciais para o funcionamento da plataforma. Não podem ser desativados.',
    required: true,
  },
  analytics: {
    label: 'Análise e monitoramento',
    description: 'Ferramentas como Microsoft Clarity e Google Analytics para entender como o produto é usado.',
    required: false,
  },
})

/**
 * Returns an expiry timestamp (ms since epoch) for the given number of days from now.
 * @param {number} days
 */
export function expiryTimestamp(days) {
  return Date.now() + days * 24 * 60 * 60 * 1000
}

/**
 * Reads the stored consent record.
 * Returns null when: no record exists, record is malformed, or record has expired.
 * @returns {{ version: string, timestamp: number, expiry: number, categories: Record<string, boolean> } | null}
 */
export function readConsent() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const stored = JSON.parse(raw)
    if (!stored || typeof stored !== 'object') return null
    if (typeof stored.expiry === 'number' && Date.now() > stored.expiry) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }

    return stored
  } catch {
    return null
  }
}

/**
 * Writes a consent record to localStorage.
 * The `necessary` category is always forced to true.
 * @param {Record<string, boolean>} categories
 */
export function writeConsent(categories) {
  const payload = {
    version: CONSENT_VERSION,
    timestamp: Date.now(),
    expiry: expiryTimestamp(CONSENT_EXPIRY_DAYS),
    categories: {
      ...Object.fromEntries(Object.keys(CONSENT_CATEGORIES).map((k) => [k, false])),
      ...categories,
      necessary: true, // always required; cannot be overridden
    },
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  return payload
}

/** Removes the stored consent record (triggers banner on next visit). */
export function clearConsent() {
  localStorage.removeItem(STORAGE_KEY)
}

/** Returns true when a non-expired consent record exists. */
export function hasValidConsent() {
  return readConsent() !== null
}

/**
 * Detects whether the browser's Do Not Track signal is enabled.
 * @returns {boolean}
 */
export function isDoNotTrack() {
  if (typeof navigator === 'undefined') return false
  return (
    navigator.doNotTrack === '1' ||
    (typeof window !== 'undefined' && window.doNotTrack === '1') ||
    navigator.msDoNotTrack === '1'
  )
}

/**
 * Returns true when the given consent category is allowed.
 * - 'necessary' is always allowed.
 * - Any other category is blocked when Do Not Track is enabled.
 * - Any other category requires a saved consent record with the category set to true.
 * @param {string} category
 */
export function isCategoryAllowed(category) {
  if (category === 'necessary') return true
  if (isDoNotTrack()) return false
  const consent = readConsent()
  if (!consent) return false
  return consent.categories?.[category] === true
}

/**
 * Saves consent with all optional categories accepted.
 */
export function acceptAllConsent() {
  return writeConsent(
    Object.fromEntries(Object.keys(CONSENT_CATEGORIES).map((k) => [k, true])),
  )
}

/**
 * Saves consent with all optional categories rejected.
 */
export function rejectAllConsent() {
  return writeConsent(
    Object.fromEntries(
      Object.keys(CONSENT_CATEGORIES).map((k) => [k, k === 'necessary']),
    ),
  )
}
