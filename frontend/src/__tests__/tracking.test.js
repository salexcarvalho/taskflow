/**
 * Unit tests for src/lib/tracking.js
 *
 * Coverage targets:
 *  - initClarity: gated by analytics consent, no duplicate scripts
 *  - initGoogleAnalytics: gated by analytics consent, no duplicate scripts
 *  - Deduplication after repeated calls
 *  - DNT blocks tracking
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { acceptAllConsent, rejectAllConsent, clearConsent } from '../lib/consent'
import { initClarity, initGoogleAnalytics, _resetLoadedTrackers } from '../lib/tracking'

// ── setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorage.clear()
  _resetLoadedTrackers()
  // Remove any injected scripts
  document.head.querySelectorAll('script[src*="clarity"], script[src*="googletagmanager"]').forEach((s) => s.remove())
  // Reset DNT
  Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true })
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'doNotTrack', { value: null, configurable: true })
  }
  delete window.clarity
  delete window.dataLayer
  delete window.gtag
})

afterEach(() => {
  vi.restoreAllMocks()
  clearConsent()
})

// ── helpers ──────────────────────────────────────────────────────────────────

function scriptCount(pattern) {
  return Array.from(document.head.querySelectorAll('script')).filter((s) => s.src?.includes(pattern)).length
}

// ── initClarity ───────────────────────────────────────────────────────────────

describe('initClarity', () => {
  it('does not inject script when no consent exists', () => {
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(0)
  })

  it('does not inject script when analytics is rejected', () => {
    rejectAllConsent()
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(0)
  })

  it('injects the script when analytics is accepted', () => {
    acceptAllConsent()
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(1)
  })

  it('sets window.clarity when analytics is accepted', () => {
    acceptAllConsent()
    initClarity('test-id')
    expect(typeof window.clarity).toBe('function')
  })

  it('does not inject duplicate script on second call', () => {
    acceptAllConsent()
    initClarity('test-id')
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(1)
  })

  it('does nothing when projectId is empty', () => {
    acceptAllConsent()
    initClarity('')
    expect(scriptCount('clarity')).toBe(0)
  })

  it('blocks script when DNT is enabled even with accepted consent', () => {
    acceptAllConsent()
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true })
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(0)
  })
})

// ── initGoogleAnalytics ───────────────────────────────────────────────────────

describe('initGoogleAnalytics', () => {
  it('does not inject script when no consent exists', () => {
    initGoogleAnalytics('G-TEST')
    expect(scriptCount('googletagmanager')).toBe(0)
  })

  it('does not inject script when analytics is rejected', () => {
    rejectAllConsent()
    initGoogleAnalytics('G-TEST')
    expect(scriptCount('googletagmanager')).toBe(0)
  })

  it('injects the script when analytics is accepted', () => {
    acceptAllConsent()
    initGoogleAnalytics('G-TEST')
    expect(scriptCount('googletagmanager')).toBe(1)
  })

  it('sets window.gtag when analytics is accepted', () => {
    acceptAllConsent()
    initGoogleAnalytics('G-TEST')
    expect(typeof window.gtag).toBe('function')
  })

  it('does not inject duplicate script on second call', () => {
    acceptAllConsent()
    initGoogleAnalytics('G-TEST')
    initGoogleAnalytics('G-TEST')
    expect(scriptCount('googletagmanager')).toBe(1)
  })

  it('does nothing when measurementId is empty', () => {
    acceptAllConsent()
    initGoogleAnalytics('')
    expect(scriptCount('googletagmanager')).toBe(0)
  })

  it('blocks script when DNT is enabled even with accepted consent', () => {
    acceptAllConsent()
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true })
    initGoogleAnalytics('G-TEST')
    expect(scriptCount('googletagmanager')).toBe(0)
  })
})

// ── deduplication across resets ───────────────────────────────────────────────

describe('deduplication', () => {
  it('allows re-injection after _resetLoadedTrackers (test utility)', () => {
    acceptAllConsent()
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(1)
    // Clean up injected script before reset
    document.head.querySelectorAll('script[src*="clarity"]').forEach((s) => s.remove())
    _resetLoadedTrackers()
    initClarity('test-id')
    expect(scriptCount('clarity')).toBe(1)
  })
})
