import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import * as aiApi from '../api/ai'
import * as authApi from '../api/auth'
import * as workspacesApi from '../api/workspaces'
import * as notificationsApi from '../api/notifications'
import { Button, Card, Modal } from '../components/ui'
import { parseSecurityPreferences, serializeSecurityPreferences } from '../lib/securityPreferences'
import { DEFAULT_SYSTEM_NAME, DEFAULT_SYSTEM_VERSION, formatSystemVersion, getSystemName, getSystemVersion } from '../lib/branding'

const TABS = [
  { id: 'branding', label: 'Branding' },
  { id: 'preferences', label: 'Preferências' },
  { id: 'ai', label: 'IA' },
  { id: 'security', label: 'Segurança' },
  { id: 'about', label: 'Sobre' },
]

const BRANDING_CROP_PRESETS = {
  logoLightDataUrl: {
    title: 'Recortar logotipo light',
    viewportWidth: 280,
    viewportHeight: 112,
    helper: 'Use zoom e posição para enquadrar a versão clara do logotipo.',
  },
  logoDarkDataUrl: {
    title: 'Recortar logotipo dark',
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

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function BrandingTab({ workspace, activeWorkspaceId, refreshWorkspaces }) {
  const { getWorkspaceBranding, updateWorkspaceBranding, theme, preferences } = useUI()
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const [cropDialog, setCropDialog] = useState(null)
  const canvasRef = useRef(null)
  const branding = getWorkspaceBranding(activeWorkspaceId) || {}

  const form = useForm({
    defaultValues: {
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      systemName: branding.systemName || '',
      systemVersion: branding.systemVersion || '',
      primaryColor: branding.primaryColor || '#0f766e',
      logoDataUrl: branding.logoDataUrl || '',
      logoLightDataUrl: branding.logoLightDataUrl || branding.logoDataUrl || '',
      logoDarkDataUrl: branding.logoDarkDataUrl || '',
      iconDataUrl: branding.iconDataUrl || '',
    },
  })

  useEffect(() => {
    form.reset({
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      systemName: branding.systemName || '',
      systemVersion: branding.systemVersion || '',
      primaryColor: branding.primaryColor || '#0f766e',
      logoDataUrl: branding.logoDataUrl || '',
      logoLightDataUrl: branding.logoLightDataUrl || branding.logoDataUrl || '',
      logoDarkDataUrl: branding.logoDarkDataUrl || '',
      iconDataUrl: branding.iconDataUrl || '',
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace?.name, workspace?.description, branding.systemName, branding.systemVersion, branding.primaryColor, branding.logoDataUrl, branding.logoLightDataUrl, branding.logoDarkDataUrl, branding.iconDataUrl])

  const saveMutation = useMutation({
    mutationFn: (payload) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, payload),
  })

  const cropMetrics = useMemo(() => {
    if (!cropDialog?.imageWidth || !cropDialog?.imageHeight) return null

    const baseScale = Math.max(
      cropDialog.viewportWidth / cropDialog.imageWidth,
      cropDialog.viewportHeight / cropDialog.imageHeight
    )
    const scale = baseScale * cropDialog.zoom
    const renderWidth = cropDialog.imageWidth * scale
    const renderHeight = cropDialog.imageHeight * scale
    const maxPanX = Math.max(0, (renderWidth - cropDialog.viewportWidth) / 2)
    const maxPanY = Math.max(0, (renderHeight - cropDialog.viewportHeight) / 2)

    return {
      renderWidth,
      renderHeight,
      panX: maxPanX * (cropDialog.panXPct / 100),
      panY: maxPanY * (cropDialog.panYPct / 100),
    }
  }, [cropDialog])

  const onSave = form.handleSubmit(async (values) => {
    setSaveMessage('')
    setSaveError('')

    try {
      await saveMutation.mutateAsync({
        name: values.workspaceName,
        branding_logo_url: values.logoLightDataUrl || values.logoDataUrl || null,
        branding_logo_light_url: values.logoLightDataUrl || null,
        branding_logo_dark_url: values.logoDarkDataUrl || null,
        branding_icon_url: values.iconDataUrl || null,
        branding_primary_color: values.primaryColor || null,
        branding_system_name: values.systemName || null,
        branding_system_version: values.systemVersion || null,
        theme_preference: theme,
        focus_timer_preferences: JSON.stringify({

          alert30: preferences?.focusAlert30Enabled,
          alert60: preferences?.focusAlert60Enabled,
          autoStart: preferences?.timerAutoStart,
        }),
      })

      updateWorkspaceBranding(activeWorkspaceId, {
        primaryColor: values.primaryColor,
        logoDataUrl: values.logoLightDataUrl || values.logoDataUrl,
        logoLightDataUrl: values.logoLightDataUrl,
        logoDarkDataUrl: values.logoDarkDataUrl,
        iconDataUrl: values.iconDataUrl,
        name: values.workspaceName,
        systemName: values.systemName,
        systemVersion: values.systemVersion,
      })

      if (workspace) {
        workspacesApi.updateWorkspace(activeWorkspaceId, {
          name: values.workspaceName,
          description: values.workspaceDescription || null,
        }).catch((err) => {
          setSaveError(err?.response?.data?.detail || 'O branding foi salvo, mas a descrição do workspace não pôde ser atualizada agora.')
        })
      }

      await refreshWorkspaces()
      setSaveMessage('Branding salvo com sucesso.')
      setTimeout(() => setSaveMessage(''), 3000)
    } catch (err) {
      setSaveError(err?.response?.data?.detail || 'Não foi possível salvar o branding agora.')
    }
  })

  const updateCropDialog = (patch) => {
    setCropDialog((current) => (current ? { ...current, ...patch } : current))
  }

  const closeCropDialog = () => setCropDialog(null)

  const applyCrop = () => {
    if (!cropDialog || !cropMetrics) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = new Image()
    img.onload = () => {
      canvas.width = cropDialog.viewportWidth
      canvas.height = cropDialog.viewportHeight
      ctx.clearRect(0, 0, cropDialog.viewportWidth, cropDialog.viewportHeight)
      ctx.drawImage(
        img,
        (cropDialog.viewportWidth - cropMetrics.renderWidth) / 2 + cropMetrics.panX,
        (cropDialog.viewportHeight - cropMetrics.renderHeight) / 2 + cropMetrics.panY,
        cropMetrics.renderWidth,
        cropMetrics.renderHeight
      )
      form.setValue(cropDialog.field, canvas.toDataURL('image/png'), { shouldDirty: true })
      closeCropDialog()
    }
    img.src = cropDialog.src
  }

  const onUploadImage = (field, file) => {
    if (!file) return
    const preset = BRANDING_CROP_PRESETS[field] || BRANDING_CROP_PRESETS.logoLightDataUrl

    const reader = new FileReader()
    reader.onload = (e) => {
      const src = e.target.result
      const img = new Image()
      img.onload = () => {
        setCropDialog({
          ...preset,
          field,
          src,
          imageWidth: img.width,
          imageHeight: img.height,
          zoom: 1,
          panXPct: 0,
          panYPct: 0,
        })
      }
      img.src = src
    }
    reader.readAsDataURL(file)
  }

  const logoLightDataUrl = form.watch('logoLightDataUrl')
  const logoDarkDataUrl = form.watch('logoDarkDataUrl')
  const iconDataUrl = form.watch('iconDataUrl')

  return (
    <Card>
      <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Branding do workspace</h2>
      {saveMessage ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</div>
      ) : null}
      {saveError ? (
        <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{saveError}</div>
      ) : null}
      <canvas ref={canvasRef} className="hidden" />
      <form onSubmit={onSave} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-name">Nome do workspace</label>
          <input id="ws-name" className="input" {...form.register('workspaceName', { required: true })} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-system-name">Nome do sistema</label>
          <input id="ws-system-name" className="input" placeholder={DEFAULT_SYSTEM_NAME} {...form.register('systemName')} />
          <p className="mt-1 text-xs text-slate-500">Substitui o nome padrão em toda a interface. Deixe vazio para usar o padrão.</p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-system-version">Versão do sistema</label>
          <input id="ws-system-version" className="input" placeholder={DEFAULT_SYSTEM_VERSION} {...form.register('systemVersion')} />
          <p className="mt-1 text-xs text-slate-500">Exibida na área Sobre e nos pontos de identificação do sistema.</p>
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
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-logo-light">Logotipo Light</label>
            <input id="ws-logo-light" type="file" accept="image/*" className="input text-sm" onChange={(e) => onUploadImage('logoLightDataUrl', e.target.files?.[0])} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-logo-dark">Logotipo Dark</label>
            <input id="ws-logo-dark" type="file" accept="image/*" className="input text-sm" onChange={(e) => onUploadImage('logoDarkDataUrl', e.target.files?.[0])} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-icon">Ícone do sistema</label>
            <input id="ws-icon" type="file" accept="image/*" className="input text-sm" onChange={(e) => onUploadImage('iconDataUrl', e.target.files?.[0])} />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Ao selecionar uma imagem, o editor de recorte abre antes de aplicar no branding. O ícone usa quadro quadrado e os logotipos usam quadro horizontal.
        </p>
        {(logoLightDataUrl || logoDarkDataUrl || iconDataUrl) ? (
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-4 sm:grid-cols-3">
            {logoLightDataUrl ? (
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">Logo Light</p>
                <img src={logoLightDataUrl} alt="Prévia do logo light" className="h-16 max-w-full rounded-lg object-contain shadow-sm" />
                <button type="button" onClick={() => form.setValue('logoLightDataUrl', '')} className="btn btn-ghost btn-sm mt-2">Remover</button>
              </div>
            ) : null}
            {logoDarkDataUrl ? (
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">Logo Dark</p>
                <div className="rounded-lg bg-slate-900 p-2">
                  <img src={logoDarkDataUrl} alt="Prévia do logo dark" className="h-16 max-w-full rounded-lg object-contain shadow-sm" />
                </div>
                <button type="button" onClick={() => form.setValue('logoDarkDataUrl', '')} className="btn btn-ghost btn-sm mt-2">Remover</button>
              </div>
            ) : null}
            {iconDataUrl ? (
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">Ícone</p>
                <img src={iconDataUrl} alt="Prévia do ícone" className="h-16 w-16 rounded-lg object-contain shadow-sm" />
                <button type="button" onClick={() => form.setValue('iconDataUrl', '')} className="btn btn-ghost btn-sm mt-2">Remover</button>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Salvando...' : 'Salvar branding'}</Button>
        </div>
      </form>

      <Modal open={Boolean(cropDialog)} title={cropDialog?.title || 'Recortar imagem'} onClose={closeCropDialog}>
        {cropDialog && cropMetrics ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-elevated)] p-4">
              <div
                className="mx-auto overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-100"
                style={{ width: cropDialog.viewportWidth, height: cropDialog.viewportHeight }}
              >
                <img
                  src={cropDialog.src}
                  alt="Pré-visualização do recorte"
                  className="pointer-events-none select-none"
                  style={{
                    width: cropMetrics.renderWidth,
                    height: cropMetrics.renderHeight,
                    maxWidth: 'none',
                    transform: `translate(${(cropDialog.viewportWidth - cropMetrics.renderWidth) / 2 + cropMetrics.panX}px, ${(cropDialog.viewportHeight - cropMetrics.renderHeight) / 2 + cropMetrics.panY}px)`,
                    transformOrigin: 'top left',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="space-y-2 text-sm font-semibold text-slate-700">
                <span>Zoom</span>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={cropDialog.zoom}
                  onChange={(event) => updateCropDialog({ zoom: Number(event.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-2 text-sm font-semibold text-slate-700">
                <span>Horizontal</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  step="1"
                  value={cropDialog.panXPct}
                  onChange={(event) => updateCropDialog({ panXPct: clamp(Number(event.target.value), -100, 100) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-2 text-sm font-semibold text-slate-700">
                <span>Vertical</span>
                <input
                  type="range"
                  min="-100"
                  max="100"
                  step="1"
                  value={cropDialog.panYPct}
                  onChange={(event) => updateCropDialog({ panYPct: clamp(Number(event.target.value), -100, 100) })}
                  className="w-full"
                />
              </label>
            </div>

            <p className="text-xs text-slate-500">{cropDialog.helper}</p>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={closeCropDialog}>Cancelar</Button>
              <Button type="button" onClick={applyCrop}>Aplicar recorte</Button>
            </div>
          </div>
        ) : null}
      </Modal>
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

function AITab({ user }) {
  const [saveMessage, setSaveMessage] = useState('')
  const canManageAi = user?.role === 'super_admin'

  const { data: config, error, refetch, isFetching } = useQuery({
    queryKey: ['ai', 'config'],
    queryFn: aiApi.getAiConfig,
    retry: false,
    enabled: canManageAi,
  })

  const { data: health, refetch: refetchHealth, isFetching: isCheckingHealth } = useQuery({
    queryKey: ['ai', 'health'],
    queryFn: aiApi.getAiHealth,
    enabled: false,
  })

  const form = useForm({
    defaultValues: {
      provider: 'openrouter',
      base_url: 'https://openrouter.ai/api/v1',
      default_model: 'google/gemini-2.0-flash-exp-1219',
      api_key: '',
      enabled: true,
    },
  })

  useEffect(() => {
    if (!config) return
    form.reset({
      provider: config.provider || 'openrouter',
      base_url: config.base_url || 'https://openrouter.ai/api/v1',
      default_model: config.default_model || '',
      api_key: '',
      enabled: Boolean(config.enabled),
    })
  }, [config, form])

  const saveMutation = useMutation({
    mutationFn: aiApi.updateAiConfig,
    onSuccess: async () => {
      await refetch()
      await refetchHealth()
      setSaveMessage('Configuração de IA salva.')
      form.setValue('api_key', '')
      setTimeout(() => setSaveMessage(''), 3000)
    },
  })

  const provider = form.watch('provider')
  const isOllama = provider === 'ollama'

  const onSave = form.handleSubmit((values) => {
    saveMutation.mutate({
      provider: values.provider,
      base_url: values.base_url,
      default_model: values.default_model,
      enabled: Boolean(values.enabled),
      ...(values.api_key ? { api_key: values.api_key } : {}),
    })
  })

  if (!canManageAi) {
    return (
      <Card>
        <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">IA</h2>
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Configuração global de provider disponível apenas para o Super-administrador da plataforma.
        </p>
      </Card>
    )
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-heading font-semibold text-slate-900">IA</h2>
          <p className="mt-1 text-sm text-slate-500">
            Configure provider global para insights, próxima ação e quebra de tarefas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className={`rounded-full px-2.5 py-1 ${health?.status === 'ok' ? 'bg-emerald-100 text-emerald-700' : health?.status === 'error' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
            {health?.status === 'ok' ? 'Provider saudável' : health?.status === 'error' ? 'Falha na validação' : 'Sem validação ativa'}
          </span>
          <button
            type="button"
            onClick={() => refetchHealth()}
            className="rounded-lg border border-[color:var(--border)] px-3 py-1.5 text-sm text-slate-700 hover:bg-[color:var(--bg-soft)]"
            disabled={isCheckingHealth}
          >
            {isCheckingHealth ? 'Testando...' : 'Testar conexão'}
          </button>
        </div>
      </div>

      {saveMessage ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</div>
      ) : null}

      {error ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error?.response?.data?.detail || error?.message || 'Não foi possível carregar a configuração de IA.'}
        </div>
      ) : null}

      {health?.status === 'error' && health?.error ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {health.error}
        </div>
      ) : null}

      <form onSubmit={onSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-provider">Provider</label>
            <select id="ai-provider" className="input" {...form.register('provider')}>
              <option value="openrouter">OpenRouter</option>
              <option value="ollama">Ollama local</option>
            </select>
          </div>
          <label className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-2.5 sm:mt-6">
            <span className="text-sm font-semibold text-slate-700">Provider habilitado</span>
            <input type="checkbox" className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]" {...form.register('enabled')} />
          </label>
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-base-url">Base URL</label>
          <input
            id="ai-base-url"
            className="input"
            placeholder={isOllama ? 'http://localhost:11434' : 'https://openrouter.ai/api/v1'}
            {...form.register('base_url', { required: true })}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-model">Modelo padrão</label>
          <input
            id="ai-model"
            className="input"
            placeholder={isOllama ? 'llama3.2' : 'google/gemini-2.0-flash-exp-1219'}
            {...form.register('default_model', { required: true })}
          />
        </div>

        {isOllama ? (
          <p className="rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-3 py-2 text-sm text-slate-600">
            Ollama local não exige API key. Garanta que o servidor esteja rodando no host informado.
          </p>
        ) : (
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ai-api-key">API key</label>
            <input
              id="ai-api-key"
              type="password"
              className="input"
              placeholder={config?.masked_api_key ? `Atual: ${config.masked_api_key}` : 'sk-or-v1-...'}
              {...form.register('api_key')}
            />
            <p className="mt-1 text-xs text-slate-500">
              Deixe em branco para preservar a chave atual. Provider atual {config?.configured ? 'configurado' : 'não configurado'}.
            </p>
          </div>
        )}

        <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-elevated)] px-4 py-3 text-sm text-slate-600">
          <p><span className="font-semibold text-slate-900">Provider ativo:</span> {config?.provider || provider}</p>
          <p><span className="font-semibold text-slate-900">Modelo:</span> {health?.model || config?.default_model || '-'}</p>
          <p><span className="font-semibold text-slate-900">Saúde:</span> {health?.status || 'desconhecida'}</p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => refetch()} disabled={isFetching}>
            Recarregar
          </Button>
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Salvando...' : 'Salvar configuração'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function SecurityTab({ activeWorkspaceId, user }) {
  const [saveMessage, setSaveMessage] = useState('')
  const [securityPrefs, setSecurityPrefs] = useState(() => parseSecurityPreferences(null))
  const [twoFactorSetup, setTwoFactorSetup] = useState(null)
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [disablePassword, setDisablePassword] = useState('')

  const { data: workspaceSettings } = useQuery({
    queryKey: ['workspace', activeWorkspaceId, 'settings', 'security'],
    queryFn: () => workspacesApi.getWorkspaceSettings(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  useEffect(() => {
    setSecurityPrefs(parseSecurityPreferences(workspaceSettings?.security_preferences))
  }, [workspaceSettings?.security_preferences])

  const saveMutation = useMutation({
    mutationFn: (nextPrefs) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, {
      security_preferences: serializeSecurityPreferences(nextPrefs),
    }),
    onSuccess: () => {
      setSaveMessage('Preferências de segurança salvas.')
      setTimeout(() => setSaveMessage(''), 2500)
    },
    onError: (error) => {
      setSaveMessage(error?.response?.data?.detail || 'Não foi possível salvar segurança.')
      setTimeout(() => setSaveMessage(''), 3500)
    },
  })

  const setup2faMutation = useMutation({
    mutationFn: authApi.setupTwoFactor,
    onSuccess: (payload) => setTwoFactorSetup(payload),
  })

  const confirm2faMutation = useMutation({
    mutationFn: (otpCode) => authApi.confirmTwoFactor(otpCode),
    onSuccess: () => {
      setSaveMessage('2FA habilitado com sucesso.')
      setTwoFactorSetup(null)
      setTwoFactorCode('')
      setTimeout(() => globalThis.location.reload(), 700)
    },
  })

  const disable2faMutation = useMutation({
    mutationFn: () => authApi.disableTwoFactor({ password: disablePassword, otp_code: twoFactorCode || undefined }),
    onSuccess: () => {
      setSaveMessage('2FA desabilitado.')
      setTwoFactorCode('')
      setDisablePassword('')
      setTimeout(() => globalThis.location.reload(), 700)
    },
  })

  const updatePreference = (field, value) => {
    const nextPrefs = { ...securityPrefs, [field]: value }
    setSecurityPrefs(nextPrefs)
    saveMutation.mutate(nextPrefs)
  }

  return (
    <Card>
      <h2 className="mb-4 text-xl font-heading font-semibold text-slate-900">Segurança</h2>
      {saveMessage ? (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{saveMessage}</div>
      ) : null}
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
            <p className="text-sm font-semibold text-slate-900">Exigir 2FA para administradores</p>
            <p className="text-xs text-slate-500">Política do workspace para contas administrativas</p>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)]"
            checked={Boolean(securityPrefs.require_admin_2fa)}
            onChange={(event) => updatePreference('require_admin_2fa', event.target.checked)}
          />
        </div>
        <div className="rounded-lg border border-[color:var(--border)] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">2FA da minha conta</p>
              <p className="text-xs text-slate-500">{user?.two_factor_enabled ? 'Ativado' : 'Não ativado'}</p>
            </div>
            {!user?.two_factor_enabled ? (
              <Button type="button" size="sm" onClick={() => setup2faMutation.mutate()} disabled={setup2faMutation.isPending}>
                {setup2faMutation.isPending ? 'Gerando...' : 'Configurar 2FA'}
              </Button>
            ) : null}
          </div>
          {twoFactorSetup ? (
            <div className="mt-3 space-y-2 rounded-lg bg-[color:var(--bg-elevated)] p-3">
              <p className="text-xs text-slate-500">Adicione este segredo no seu app autenticador e confirme o código.</p>
              <code className="block break-all rounded bg-white px-2 py-1 text-xs text-slate-700">{twoFactorSetup.secret}</code>
              <input className="input" inputMode="numeric" placeholder="Código de 6 dígitos" value={twoFactorCode} onChange={(event) => setTwoFactorCode(event.target.value)} />
              <Button type="button" size="sm" onClick={() => confirm2faMutation.mutate(twoFactorCode)} disabled={confirm2faMutation.isPending || twoFactorCode.length < 6}>
                {confirm2faMutation.isPending ? 'Confirmando...' : 'Confirmar 2FA'}
              </Button>
            </div>
          ) : null}
          {user?.two_factor_enabled ? (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input className="input" type="password" placeholder="Senha atual" value={disablePassword} onChange={(event) => setDisablePassword(event.target.value)} />
              <input className="input" inputMode="numeric" placeholder="Código 2FA" value={twoFactorCode} onChange={(event) => setTwoFactorCode(event.target.value)} />
              <Button type="button" variant="ghost" size="sm" onClick={() => disable2faMutation.mutate()} disabled={disable2faMutation.isPending || !disablePassword}>
                Desativar
              </Button>
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Sessões ativas</p>
            <p className="text-xs text-slate-500">Defina timeout padrão para encerrar sessões inativas</p>
          </div>
          <select
            className="input max-w-[160px]"
            value={String(securityPrefs.session_timeout_minutes || 60)}
            onChange={(event) => updatePreference('session_timeout_minutes', Number(event.target.value))}
          >
            <option value="30">30 minutos</option>
            <option value="60">1 hora</option>
            <option value="240">4 horas</option>
            <option value="480">8 horas</option>
          </select>
        </div>
      </div>
    </Card>
  )
}

function AboutTab({ activeWorkspaceId }) {
  const { getWorkspaceBranding, getWorkspaceLogo, theme } = useUI()
  const branding = getWorkspaceBranding(activeWorkspaceId) || {}
  const systemName = getSystemName(branding)
  const version = getSystemVersion(branding)
  const logo = getWorkspaceLogo(activeWorkspaceId, theme)

  return (
    <Card>
      <h2 className="mb-6 text-lg font-heading font-bold text-slate-900">Sobre o sistema</h2>
      <div className="space-y-4">
        <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-soft)] px-5 py-4">
          <div className="flex items-center gap-3">
            {logo ? (
              <img src={logo} alt={systemName} className="h-10 max-w-[12rem] object-contain" />
            ) : null}
            <div>
              <span className="text-sm font-semibold text-slate-700">Sistema</span>
              <p className="text-base font-bold text-slate-900">{systemName}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-soft)] px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Versão</span>
            <span className="rounded-full bg-[color:var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[color:var(--color-primary-dark)]">
              {formatSystemVersion(version)}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-soft)] px-5 py-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Plataforma</span>
            <span className="text-sm text-slate-500">{systemName} SaaS</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">Stack</span>
            <span className="text-sm text-slate-500">React 18 · FastAPI · PostgreSQL</span>
          </div>
        </div>
        <p className="text-xs text-slate-400 text-center pt-2">
          Configure nome, versão e logotipos na aba Branding.
        </p>
      </div>
    </Card>
  )
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('branding')
  const { user, workspaces, activeWorkspaceId, refreshWorkspaces } = useAuth()

  const workspace = workspaces.find((w) => w.id === activeWorkspaceId) || null

  useEffect(() => {
    const params = new URLSearchParams(globalThis.location.search)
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
          {activeTab === 'ai' && <AITab user={user} />}
          {activeTab === 'security' && <SecurityTab activeWorkspaceId={activeWorkspaceId} user={user} />}
          {activeTab === 'about' && <AboutTab activeWorkspaceId={activeWorkspaceId} />}
        </div>
      </div>
    </div>
  )
}
