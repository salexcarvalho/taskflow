const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function normalizeHex(color, fallback) {
  const value = String(color || '').trim()
  if (!HEX_COLOR_RE.test(value)) return fallback

  if (value.length === 4) {
    return `#${value.slice(1).split('').map((char) => char + char).join('')}`.toLowerCase()
  }

  return value.toLowerCase()
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex, '#2563eb').slice(1)
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  }
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0')).join('')}`
}

function mixColors(colorA, colorB, ratio) {
  const safeRatio = clamp(ratio, 0, 1)
  const source = hexToRgb(colorA)
  const target = hexToRgb(colorB)

  return rgbToHex({
    r: source.r + (target.r - source.r) * safeRatio,
    g: source.g + (target.g - source.g) * safeRatio,
    b: source.b + (target.b - source.b) * safeRatio,
  })
}

function darken(color, amount) {
  return mixColors(color, '#000000', amount)
}

function lighten(color, amount) {
  return mixColors(color, '#ffffff', amount)
}

function getChannelLuminance(channel) {
  const value = channel / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function getRelativeLuminance(color) {
  const { r, g, b } = hexToRgb(color)
  return 0.2126 * getChannelLuminance(r) + 0.7152 * getChannelLuminance(g) + 0.0722 * getChannelLuminance(b)
}

function getContrastRatio(colorA, colorB) {
  const luminanceA = getRelativeLuminance(colorA)
  const luminanceB = getRelativeLuminance(colorB)
  const lighter = Math.max(luminanceA, luminanceB)
  const darker = Math.min(luminanceA, luminanceB)
  return (lighter + 0.05) / (darker + 0.05)
}

function pickAccessibleForeground(color) {
  const dark = '#0f172a'
  const light = '#ffffff'
  return getContrastRatio(color, dark) >= getContrastRatio(color, light) ? dark : light
}

export function buildPrimaryThemeTokens({
  primaryColor,
  gradientStart,
  gradientEnd,
  theme = 'light',
}) {
  const base = normalizeHex(primaryColor, '#2563eb')
  const start = normalizeHex(gradientStart, lighten(base, 0.08))
  const end = normalizeHex(gradientEnd, lighten(base, 0.24))
  const bgBase = theme === 'dark' ? '#0f172a' : '#ffffff'

  const hover = darken(base, theme === 'dark' ? 0.12 : 0.14)
  const active = darken(base, theme === 'dark' ? 0.22 : 0.24)
  const light = lighten(base, theme === 'dark' ? 0.18 : 0.34)
  const softBg = mixColors(base, bgBase, theme === 'dark' ? 0.82 : 0.88)
  const border = mixColors(base, bgBase, theme === 'dark' ? 0.62 : 0.72)
  const contrast = pickAccessibleForeground(base)

  return {
    '--color-primary': base,
    '--color-primary-dark': hover,
    '--color-primary-hover': hover,
    '--color-primary-active': active,
    '--color-primary-light': light,
    '--color-primary-bg': softBg,
    '--color-primary-border': border,
    '--color-primary-contrast': contrast,
    '--color-primary-gradient-start': start,
    '--color-primary-gradient-end': end,
    '--brand': base,
    '--brand-strong': active,
    '--color-success': base,
    '--focus': lighten(base, theme === 'dark' ? 0.28 : 0.18),
  }
}

export function setPrimaryColor(color, options = {}, root = document.documentElement) {
  return applyPrimaryThemeTokens({ ...options, primaryColor: color }, root)
}

export function applyPrimaryThemeTokens(options, root = document.documentElement) {
  const tokens = buildPrimaryThemeTokens(options)
  Object.entries(tokens).forEach(([key, value]) => {
    root.style.setProperty(key, value)
  })
  return tokens
}
