import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as workspacesApi from '../api/workspaces'
import * as notificationsApi from '../api/notifications'
import { Button, Card } from '../components/ui'

const TABS = [
  { id: 'branding', label: 'Branding' },
  { id: 'preferences', label: 'Preferências' },
  { id: 'security', label: 'Segurança' },
]

function BrandingTab({ workspace, activeWorkspaceId, refreshWorkspaces }) {
  const { getWorkspaceBranding, updateWorkspaceBranding, theme, preferences } = useUI()
  const [saveMessage, setSaveMessage] = useState('')
  const canvasRef = useRef(null)
  const branding = getWorkspaceBranding(activeWorkspaceId) || {}

  const form = useForm({
    defaultValues: {
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      primaryColor: branding.primaryColor || '#0f766e',
      logoDataUrl: branding.logoDataUrl || '',
    },
  })

  useEffect(() => {
    form.reset({
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      primaryColor: branding.primaryColor || '#0f766e',
      logoDataUrl: branding.logoDataUrl || '',
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace?.name, workspace?.description, branding.primaryColor, branding.logoDataUrl])

  const saveMutation = useMutation({
    mutationFn: (payload) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, payload),
    onSuccess: async () => {
      await refreshWorkspaces()
      setSaveMessage('Branding salvo com sucesso.')
      setTimeout(() => setSaveMessage(''), 3000)
    },
  })

  const onSave = form.handleSubmit(async (values) => {
    updateWorkspaceBranding(activeWorkspaceId, {
      primaryColor: values.primaryColor,
      logoDataUrl: values.logoDataUrl,
      name: values.workspaceName,
    })
    saveMutation.mutate({
      name: values.workspaceName,
      branding_logo_url: values.logoDataUrl || null,
      branding_primary_color: values.primaryColor || null,
      theme_preference: theme,
      focus_timer_preferences: JSON.stringify({
        alert30: preferences?.focusAlert30Enabled,
        alert60: preferences?.focusAlert60Enabled,
        autoStart: preferences?.timerAutoStart,
      }),
    })
    if (workspace) {
      workspacesApi.updateWorkspace(activeWorkspaceId, {
        name: values.workspaceName,
        description: values.workspaceDescription || null,
      }).catch(() => undefined)
    }
  })

  const onUploadLogo = (file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const src = e.target.result
      const img = new Image()
      img.onload = () => {
        const canvas = canvasRef.current
        if (!canvas) return
        const size = Math.min(img.width, img.height)
        canvas.width = 128
        canvas.height = 128
        const ctx = canvas.getContext('2d')
        ctx.clearRect(0, 0, 128, 128)
        ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 128, 128)
        form.setValue('logoDataUrl', canvas.toDataURL('image/png'))
      }
      img.src = src
    }
    reader.readAsDataURL(file)
  }

  const logoDataUrl = form.watch('logoDataUrl')

  return (
    <Card>
      <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Branding do workspace</h2>
      {saveMessage ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</div>
      ) : null}
      <canvas ref={canvasRef} className="hidden" />
      <form onSubmit={onSave} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-name">Nome do workspace</label>
          <input id="ws-name" className="input" {...form.register('workspaceName', { required: true })} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-desc">Descrição</label>
          <textarea id="ws-desc" className="input" rows={3} {...form.register('workspaceDescription')} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-color">Cor primária</label>
            <input id="ws-color" type="color" className="h-11 w-full rounded-lg border border-[color:var(--border)]" {...form.register('primaryColor')} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-logo">Logotipo</label>
            <input id="ws-logo" type="file" accept="image/*" className="input text-sm" onChange={(e) => onUploadLogo(e.target.files?.[0])} />
          </div>
        </div>
        {logoDataUrl ? (
          <div className="flex items-center gap-4 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-4">
            <img src={logoDataUrl} alt="Prévia do logo" className="h-16 w-16 rounded-lg object-cover shadow-sm" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-700">Prévia do logo (128×128 px)</p>
              <p className="text-xs text-slate-500">Imagem recortada e centrada automaticamente.</p>
            </div>
            <button type="button" onClick={() => form.setValue('logoDataUrl', '')} className="rounded-md border border-[color:var(--border)] px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-[color:var(--bg-soft)]">Remover</button>
          </div>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Salvando...' : 'Salvar branding'}</Button>
        </div>
      </form>
    </Card>
  )
}

function PreferencesTab({ activeWorkspaceId }) {
  const { preferences, setPreference, theme, setTheme } = useUI()
  const [saveMessage, setSaveMessage] = useState('')

  const { data: notificationPrefs, refetch: refetchNotificationPrefs } = useQuery({
    queryKey: ['notifications', 'preferences', activeWorkspaceId],
    queryFn: () => notificationsApi.getNotificationPreferences(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const saveMutation = useMutation({
    mutationFn: (payload) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, payload),
  })

  const updateNotifMutation = useMutation({
    mutationFn: (payload) => notificationsApi.updateNotificationPreferences(activeWorkspaceId, payload),
    onSuccess: () => refetchNotificationPrefs(),
  })

  const handleToggle = (key, value) => {
    const nextPrefs = { ...preferences, [key]: value }
    setPreference(key, value)
    saveMutation.mutate({
      theme_preference: theme,
      focus_timer_preferences: JSON.stringify({
        alert30: nextPrefs.focusAlert30Enabled,
        alert60: nextPrefs.focusAlert60Enabled,
        autoStart: nextPrefs.timerAutoStart,
      }),
    })
    setSaveMessage('Preferências salvas.')
    setTimeout(() => setSaveMessage(''), 2000)
  }

  return (
    <Card>
      <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Preferências</h2>
      {saveMessage ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</div>
      ) : null}
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-2.5">
          <span className="text-sm font-semibold text-slate-700">Tema</span>
          <select className="input max-w-[160px] py-1 text-sm" value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-2.5">
          <span className="text-sm font-semibold text-slate-700">Notificações in-app</span>
          <input type="checkbox" className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]" checked={Boolean(notificationPrefs?.in_app_enabled)} onChange={(e) => updateNotifMutation.mutate({ in_app_enabled: e.target.checked })} />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-2.5">
          <span className="text-sm font-semibold text-slate-700">Notificações por e-mail</span>
          <input type="checkbox" className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]" checked={Boolean(notificationPrefs?.email_enabled)} onChange={(e) => updateNotifMutation.mutate({ email_enabled: e.target.checked })} />
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-[color:var(--border)] px-3 py-2.5">
          <label className="text-sm font-semibold text-slate-700">Início do silêncio<input type="time" className="input mt-1 text-sm" value={notificationPrefs?.quiet_hours_start || ''} onChange={(e) => updateNotifMutation.mutate({ quiet_hours_start: e.target.value || null })} /></label>
          <label className="text-sm font-semibold text-slate-700">Fim do silêncio<input type="time" className="input mt-1 text-sm" value={notificationPrefs?.quiet_hours_end || ''} onChange={(e) => updateNotifMutation.mutate({ quiet_hours_end: e.target.value || null })} /></label>
        </div>
        {[
          { key: 'focusAlert30Enabled', label: 'Alerta de 30 minutos' },
          { key: 'focusAlert60Enabled', label: 'Alerta de 60 minutos' },
          { key: 'timerAutoStart', label: 'Auto iniciar timer de foco' },
          { key: 'hideSidebar', label: 'Ocultar sidebar' },
          { key: 'hideHeader', label: 'Ocultar header' },
        ].map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-2.5">
            <span className="text-sm font-semibold text-slate-700">{label}</span>
            <input type="checkbox" className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]" checked={Boolean(preferences[key])} onChange={(e) => handleToggle(key, e.target.checked)} />
          </div>
        ))}
      </div>
    </Card>
  )
}

function SecurityTab() {
  return (
    <Card>
      <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Segurança</h2>
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Alterar senha</p>
            <p className="text-xs text-slate-500">Atualize sua senha de acesso</p>
          </div>
          <Link to="/account?tab=security" className="rounded-lg border border-[color:var(--border)] px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]">Alterar →</Link>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Autenticação de Dois Fatores (2FA)</p>
            <p className="text-xs text-slate-500">Em breve — camada extra de segurança</p>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">Em breve</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Sessões ativas</p>
            <p className="text-xs text-slate-500">Visualize e encerre sessões em outros dispositivos</p>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">Em breve</span>
        </div>
      </div>
    </Card>
  )
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('branding')
  const { workspaces, activeWorkspaceId, refreshWorkspaces } = useAuth()

  const workspace = workspaces.find((w) => w.id === activeWorkspaceId) || null

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tab = params.get('tab')
    if (tab && TABS.some((t) => t.id === tab)) setActiveTab(tab)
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
            {TABS.map((tab) => (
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
          {activeTab === 'security' && <SecurityTab />}
        </div>
      </div>
    </div>
  )
}
