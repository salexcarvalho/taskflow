import { useEffect, useState } from 'react'
import { Card } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import AboutTab from '../features/settings/components/AboutTab'
import AITab from '../features/settings/components/AITab'
import BrandingTab from '../features/settings/components/BrandingTab'
import PreferencesTab from '../features/settings/components/PreferencesTab'
import SecurityTab from '../features/settings/components/SecurityTab'
import { SETTINGS_TABS } from '../features/settings/constants/settingsTabs'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('branding')
  const { user, workspaces, activeWorkspaceId, refreshWorkspaces } = useAuth()

  const workspace = workspaces.find((item) => item.id === activeWorkspaceId) || null

  useEffect(() => {
    const params = new URLSearchParams(globalThis.location.search)
    const tab = params.get('tab')
    if (tab && SETTINGS_TABS.some((item) => item.id === tab)) setActiveTab(tab)
  }, [])

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Preferências do workspace</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Configurações</h1>
        <p className="mt-1 text-slate-500">Branding, preferências e segurança do workspace.</p>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[200px_1fr]">
        <Card>
          <nav className="space-y-1" aria-label="Abas de configuração">
            {SETTINGS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[color:var(--color-primary-dark)] text-white'
                    : 'text-slate-600 hover:bg-[color:var(--bg-soft)] hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </Card>

        <div>
          {activeTab === 'branding' && (
            <BrandingTab workspace={workspace} activeWorkspaceId={activeWorkspaceId} refreshWorkspaces={refreshWorkspaces} />
          )}
          {activeTab === 'preferences' && <PreferencesTab activeWorkspaceId={activeWorkspaceId} />}
          {activeTab === 'ai' && <AITab user={user} />}
          {activeTab === 'security' && <SecurityTab activeWorkspaceId={activeWorkspaceId} user={user} />}
          {activeTab === 'about' && <AboutTab activeWorkspaceId={activeWorkspaceId} />}
        </div>
      </div>
    </div>
  )
}