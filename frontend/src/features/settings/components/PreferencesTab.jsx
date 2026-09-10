import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import * as notificationsApi from '../../../api/notifications'
import * as workspacesApi from '../../../api/workspaces'
import { Card } from '../../../components/ui'
import { useUI } from '../../../context/UIContext'

export default function PreferencesTab({ activeWorkspaceId }) {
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