/**
 * Unit tests for src/lib/consent.js
 *
 * Coverage targets:
 *  - readConsent / writeConsent / clearConsent
 *  - hasValidConsent
 *  - isDoNotTrack
 *  - isCategoryAllowed
 *  - acceptAllConsent / rejectAllConsent
 *  - Expiry handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  STORAGE_KEY,
  CONSENT_VERSION,
  CONSENT_EXPIRY_DAYS,
  readConsent,
  writeConsent,
  clearConsent,
  hasValidConsent,
  isDoNotTrack,
  isCategoryAllowed,
  acceptAllConsent,
  rejectAllConsent,
  expiryTimestamp,
} from '../lib/consent'

// ── helpers ─────────────────────────────────────────────────────────────────

function storeRaw(obj) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(obj))
}

// ── setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  localStorage.clear()
  // Reset DNT to default (not enabled)
  Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true })
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'doNotTrack', { value: null, configurable: true })
  }
})

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

// ── expiryTimestamp ───────────────────────────────────────────────────────────

describe('expiryTimestamp', () => {
  it('returns a timestamp in the future for positive days', () => {
    const before = Date.now()
    const result = expiryTimestamp(1)
    const after = Date.now()
    expect(result).toBeGreaterThanOrEqual(before + 24 * 60 * 60 * 1000)
    expect(result).toBeLessThanOrEqual(after + 24 * 60 * 60 * 1000)
  })
})

// ── readConsent ───────────────────────────────────────────────────────────────

describe('readConsent', () => {
  it('returns null when localStorage is empty', () => {
    expect(readConsent()).toBeNull()
  })

  it('returns null for malformed JSON', () => {
    localStorage.setItem(STORAGE_KEY, 'not-json')
    expect(readConsent()).toBeNull()
  })

  it('returns null for non-object values', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(42))
    expect(readConsent()).toBeNull()
  })

  it('returns the consent object when valid and not expired', () => {
    const payload = writeConsent({ analytics: true })
    const result = readConsent()
    expect(result).toMatchObject({ version: CONSENT_VERSION, categories: { necessary: true, analytics: true } })
    expect(result.expiry).toBeGreaterThan(Date.now())
    expect(result.timestamp).toBeLessThanOrEqual(Date.now())
    void payload
  })

  it('returns null and removes storage when consent is expired', () => {
    storeRaw({ version: CONSENT_VERSION, timestamp: 1000, expiry: Date.now() - 1, categories: { necessary: true } })
    expect(readConsent()).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('returns the record when expiry field is absent (legacy)', () => {
    storeRaw({ version: CONSENT_VERSION, timestamp: Date.now(), categories: { necessary: true } })
    expect(readConsent()).not.toBeNull()
  })
})

// ── writeConsent ─────────────────────────────────────────────────────────────

describe('writeConsent', () => {
  it('always sets necessary=true regardless of input', () => {
    const result = writeConsent({ necessary: false, analytics: false })
    expect(result.categories.necessary).toBe(true)
  })

  it('stores the correct version and expiry', () => {
    const result = writeConsent({ analytics: true })
    expect(result.version).toBe(CONSENT_VERSION)
    const expectedExpiry = Date.now() + CONSENT_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    expect(result.expiry).toBeGreaterThan(Date.now())
    expect(result.expiry).toBeLessThanOrEqual(expectedExpiry + 1000)
  })

  it('persists to localStorage', () => {
    writeConsent({ analytics: false })
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
  })

  it('returns an object with timestamp close to now', () => {
    const before = Date.now()
    const result = writeConsent({ analytics: false })
    expect(result.timestamp).toBeGreaterThanOrEqual(before)
    expect(result.timestamp).toBeLessThanOrEqual(Date.now())
  })
})

// ── clearConsent ─────────────────────────────────────────────────────────────

describe('clearConsent', () => {
  it('removes the item from localStorage', () => {
    writeConsent({ analytics: true })
    clearConsent()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

// ── hasValidConsent ───────────────────────────────────────────────────────────

describe('hasValidConsent', () => {
  it('returns false when no consent exists', () => {
    expect(hasValidConsent()).toBe(false)
  })

  it('returns true after writing consent', () => {
    writeConsent({ analytics: true })
    expect(hasValidConsent()).toBe(true)
  })

  it('returns false after consent expires', () => {
    storeRaw({ version: CONSENT_VERSION, timestamp: 1000, expiry: Date.now() - 1, categories: { necessary: true } })
    expect(hasValidConsent()).toBe(false)
  })
})

// ── isDoNotTrack ─────────────────────────────────────────────────────────────

describe('isDoNotTrack', () => {
  it('returns false when DNT is not set', () => {
    expect(isDoNotTrack()).toBe(false)
  })

  it('returns true when navigator.doNotTrack is "1"', () => {
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true })
    expect(isDoNotTrack()).toBe(true)
  })

  it('returns true when window.doNotTrack is "1"', () => {
    Object.defineProperty(window, 'doNotTrack', { value: '1', configurable: true })
    expect(isDoNotTrack()).toBe(true)
  })
})

// ── isCategoryAllowed ─────────────────────────────────────────────────────────

describe('isCategoryAllowed', () => {
  it('always allows "necessary"', () => {
    expect(isCategoryAllowed('necessary')).toBe(true)
  })

  it('blocks analytics when no consent exists', () => {
    expect(isCategoryAllowed('analytics')).toBe(false)
  })

  it('allows analytics when user accepted', () => {
    acceptAllConsent()
    expect(isCategoryAllowed('analytics')).toBe(true)
  })

  it('blocks analytics when user rejected', () => {
    rejectAllConsent()
    expect(isCategoryAllowed('analytics')).toBe(false)
  })

  it('blocks analytics when DNT is enabled even if user accepted', () => {
    acceptAllConsent()
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true })
    expect(isCategoryAllowed('analytics')).toBe(false)
  })

  it('blocks unknown categories when no consent', () => {
    expect(isCategoryAllowed('marketing')).toBe(false)
  })

  it('blocks unknown categories when DNT is enabled', () => {
    acceptAllConsent()
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true })
    expect(isCategoryAllowed('marketing')).toBe(false)
  })
})

// ── acceptAllConsent ──────────────────────────────────────────────────────────

describe('acceptAllConsent', () => {
  it('sets all categories to true', () => {
    const result = acceptAllConsent()
    expect(result.categories.necessary).toBe(true)
    expect(result.categories.analytics).toBe(true)
  })

  it('makes hasValidConsent return true', () => {
    acceptAllConsent()
    expect(hasValidConsent()).toBe(true)
  })
})

// ── rejectAllConsent ──────────────────────────────────────────────────────────

describe('rejectAllConsent', () => {
  it('sets only necessary=true, analytics=false', () => {
    const result = rejectAllConsent()
    expect(result.categories.necessary).toBe(true)
    expect(result.categories.analytics).toBe(false)
  })

  it('blocks analytics after rejection', () => {
    rejectAllConsent()
    expect(isCategoryAllowed('analytics')).toBe(false)
  })

  it('makes hasValidConsent return true (preference is saved)', () => {
    rejectAllConsent()
    expect(hasValidConsent()).toBe(true)
  })
})

// ── custom categories ─────────────────────────────────────────────────────────

describe('custom consent categories', () => {
  it('allows a custom category when explicitly set to true', () => {
    writeConsent({ analytics: true, marketing: true })
    const stored = readConsent()
    expect(stored.categories.marketing).toBe(true)
  })

  it('blocks a custom category when set to false', () => {
    writeConsent({ analytics: false, marketing: false })
    expect(isCategoryAllowed('marketing')).toBe(false)
  })
})
