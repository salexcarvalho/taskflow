import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import * as authApi from '../../../api/auth'
import * as workspacesApi from '../../../api/workspaces'
import { Button, Card } from '../../../components/ui'
import { parseSecurityPreferences, serializeSecurityPreferences } from '../../../lib/securityPreferences'

export default function SecurityTab({ activeWorkspaceId, user }) {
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