/**
 * Tracking Initialization — gated by consent
 *
 * All tracking scripts are loaded only after explicit user consent via isCategoryAllowed().
 * Deduplication is enforced via the _loaded Set — scripts are never injected twice.
 *
 * To add a new tracking script:
 *   1. Add a new export function (e.g. initHotjar).
 *   2. Gate the call with isCategoryAllowed('<category>').
 *   3. Use a unique key in _loaded to prevent duplicates.
 *   4. Call the function from ConsentContext after consent is granted.
 */

import { isCategoryAllowed } from './consent'

/** Tracks which scripts have already been injected. */
const _loaded = new Set()

/**
 * Exposed only for test resets. Do not call in production code.
 * @internal
 */
export function _resetLoadedTrackers() {
  _loaded.clear()
}

/**
 * Appends a script element to <head> exactly once per unique id.
 * @param {string} id Deduplication key
 * @param {string} src Script URL
 */
function appendScript(id, src) {
  if (_loaded.has(id)) return
  _loaded.add(id)
  const script = document.createElement('script')
  script.async = true
  script.src = src
  document.head.appendChild(script)
}

/**
 * Initializes Microsoft Clarity — requires 'analytics' consent.
 * @param {string} projectId  Value of VITE_CLARITY_PROJECT_ID
 */
export function initClarity(projectId) {
  if (!projectId || !isCategoryAllowed('analytics')) return
  if (_loaded.has('clarity')) return
  _loaded.add('clarity')

  // Official Clarity inline init
  window.clarity =
    window.clarity ||
    function () {
      (window.clarity.q = window.clarity.q || []).push(arguments)
    }
  appendScript('clarity-script', `https://www.clarity.ms/tag/${projectId}`)
}

/**
 * Initializes Google Analytics (GA4) — requires 'analytics' consent.
 * @param {string} measurementId  Value of VITE_GA_MEASUREMENT_ID
 */
export function initGoogleAnalytics(measurementId) {
  if (!measurementId || !isCategoryAllowed('analytics')) return
  if (_loaded.has('ga')) return
  _loaded.add('ga')

  window.dataLayer = window.dataLayer || []
  function gtag() {
    window.dataLayer.push(arguments)
  }
  window.gtag = gtag
  gtag('js', new Date())
  gtag('config', measurementId)

  appendScript('ga-script', `https://www.googletagmanager.com/gtag/js?id=${measurementId}`)
}
