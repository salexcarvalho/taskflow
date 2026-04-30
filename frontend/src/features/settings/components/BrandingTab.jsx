import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as workspacesApi from '../../../api/workspaces'
import { Button, Card } from '../../../components/ui'
import { useUI } from '../../../context/UIContext'
import {
  DEFAULT_PRIMARY_COLOR,
  DEFAULT_PRIMARY_GRADIENT_END,
  DEFAULT_PRIMARY_GRADIENT_START,
  DEFAULT_SYSTEM_NAME,
  DEFAULT_SYSTEM_VERSION,
} from '../../../lib/branding'
import useBrandingCrop from '../hooks/useBrandingCrop'
import BrandingCropModal from './BrandingCropModal'

export default function BrandingTab({ workspace, activeWorkspaceId, refreshWorkspaces }) {
  const { getWorkspaceBranding, updateWorkspaceBranding, theme, preferences } = useUI()
  const [saveMessage, setSaveMessage] = useState('')
  const [saveError, setSaveError] = useState('')
  const branding = getWorkspaceBranding(activeWorkspaceId) || {}

  const form = useForm({
    defaultValues: {
      workspaceName: workspace?.name || '',
      workspaceDescription: workspace?.description || '',
      systemName: branding.systemName || '',
      systemVersion: branding.systemVersion || '',
      primaryColor: branding.primaryColor || DEFAULT_PRIMARY_COLOR,
      primaryGradientStart: branding.primaryGradientStart || DEFAULT_PRIMARY_GRADIENT_START,
      primaryGradientEnd: branding.primaryGradientEnd || DEFAULT_PRIMARY_GRADIENT_END,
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
      primaryColor: branding.primaryColor || DEFAULT_PRIMARY_COLOR,
      primaryGradientStart: branding.primaryGradientStart || DEFAULT_PRIMARY_GRADIENT_START,
      primaryGradientEnd: branding.primaryGradientEnd || DEFAULT_PRIMARY_GRADIENT_END,
      logoDataUrl: branding.logoDataUrl || '',
      logoLightDataUrl: branding.logoLightDataUrl || branding.logoDataUrl || '',
      logoDarkDataUrl: branding.logoDarkDataUrl || '',
      iconDataUrl: branding.iconDataUrl || '',
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace?.name, workspace?.description, branding.systemName, branding.systemVersion, branding.primaryColor, branding.primaryGradientStart, branding.primaryGradientEnd, branding.logoDataUrl, branding.logoLightDataUrl, branding.logoDarkDataUrl, branding.iconDataUrl])

  const saveMutation = useMutation({
    mutationFn: (payload) => workspacesApi.updateWorkspaceSettings(activeWorkspaceId, payload),
  })
  const {
    applyCrop,
    canvasRef,
    closeCropDialog,
    cropDialog,
    cropMetrics,
    onUploadImage,
    updateCropDialog,
  } = useBrandingCrop(form)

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
        primaryGradientStart: values.primaryGradientStart,
        primaryGradientEnd: values.primaryGradientEnd,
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

  const logoLightDataUrl = form.watch('logoLightDataUrl')
  const logoDarkDataUrl = form.watch('logoDarkDataUrl')
  const iconDataUrl = form.watch('iconDataUrl')
  const primaryColor = form.watch('primaryColor')
  const primaryGradientStart = form.watch('primaryGradientStart')
  const primaryGradientEnd = form.watch('primaryGradientEnd')

  useEffect(() => {
    if (!activeWorkspaceId) return

    updateWorkspaceBranding(activeWorkspaceId, {
      primaryColor: primaryColor || DEFAULT_PRIMARY_COLOR,
      primaryGradientStart: primaryGradientStart || DEFAULT_PRIMARY_GRADIENT_START,
      primaryGradientEnd: primaryGradientEnd || DEFAULT_PRIMARY_GRADIENT_END,
    })
  }, [activeWorkspaceId, primaryColor, primaryGradientEnd, primaryGradientStart, updateWorkspaceBranding])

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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-color">Cor primária</label>
            <input id="ws-color" type="color" className="h-11 w-full rounded-lg border border-[color:var(--border)]" {...form.register('primaryColor')} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-gradient-start">Gradiente início</label>
            <input id="ws-gradient-start" type="color" className="h-11 w-full rounded-lg border border-[color:var(--border)]" {...form.register('primaryGradientStart')} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700" htmlFor="ws-gradient-end">Gradiente fim</label>
            <input id="ws-gradient-end" type="color" className="h-11 w-full rounded-lg border border-[color:var(--border)]" {...form.register('primaryGradientEnd')} />
          </div>
          <div className="rounded-lg border border-[color:var(--color-primary-border)] bg-[color:var(--color-primary-bg)] p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">Live preview</p>
            <div className="mt-2 h-11 rounded-lg" style={{ background: `linear-gradient(135deg, ${primaryGradientStart || DEFAULT_PRIMARY_GRADIENT_START}, ${primaryGradientEnd || DEFAULT_PRIMARY_GRADIENT_END})` }} />
            <p className="mt-2 text-xs text-slate-600">O preview aplica em tempo real e fica salvo localmente por workspace.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

      <BrandingCropModal
        cropDialog={cropDialog}
        cropMetrics={cropMetrics}
        onApply={applyCrop}
        onClose={closeCropDialog}
        onUpdate={updateCropDialog}
      />
    </Card>
  )
}