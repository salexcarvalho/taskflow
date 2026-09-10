export const SETTINGS_TABS = [
  { id: 'branding', label: 'Identidade visual' },
  { id: 'preferences', label: 'Preferências' },
  { id: 'ai', label: 'IA' },
  { id: 'security', label: 'Segurança' },
  { id: 'about', label: 'Sobre' },
]

export const BRANDING_CROP_PRESETS = {
  logoLightDataUrl: {
    title: 'Recortar logotipo claro',
    viewportWidth: 280,
    viewportHeight: 112,
    helper: 'Use zoom e posição para enquadrar a versão clara do logotipo.',
  },
  logoDarkDataUrl: {
    title: 'Recortar logotipo escuro',
    viewportWidth: 280,
    viewportHeight: 112,
    helper: 'Use zoom e posição para enquadrar a versão escura do logotipo.',
  },
  iconDataUrl: {
    title: 'Recortar ícone do sistema',
    viewportWidth: 160,
    viewportHeight: 160,
    helper: 'O ícone é exportado em formato quadrado para sidebar e atalhos do sistema.',
  },
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}