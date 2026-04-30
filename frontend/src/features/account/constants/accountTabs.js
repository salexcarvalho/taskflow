export const ACCOUNT_TABS = [
  { id: 'profile', label: 'Perfil' },
  { id: 'security', label: 'Segurança' },
]

export function isValidAccountTab(tabId) {
  return ACCOUNT_TABS.some((tab) => tab.id === tabId)
}