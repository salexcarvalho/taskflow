import { Card } from '../../../components/ui'
import { DETAIL_TAB_LABELS } from '../constants/permissionsConfig'

function ToggleField({ checked, label, onChange, title, description }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <div className="relative inline-flex cursor-pointer items-center">
        <input
          type="checkbox"
          aria-label={label}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="sr-only peer"
        />
        <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
      </div>
    </div>
  )
}

function StaticToggleField({ label, title, description }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <div className="relative inline-flex cursor-pointer items-center">
        <input type="checkbox" aria-label={label} defaultChecked className="sr-only peer" />
        <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
      </div>
    </div>
  )
}

export default function DetailedSettingsCard({ detailTab, securityPrefs, setDetailTab, updateSecurityPreference }) {
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">Ajustes Detalhados</h2>
          <p className="text-sm text-slate-500">Configurações específicas por contexto de recurso.</p>
        </div>
        <div className="flex gap-1 rounded-lg border border-[color:var(--border)] p-0.5">
          {Object.keys(DETAIL_TAB_LABELS).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setDetailTab(tab)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                detailTab === tab ? 'bg-[color:var(--bg-elevated)] text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {DETAIL_TAB_LABELS[tab]}
            </button>
          ))}
        </div>
      </div>

      {detailTab === 'general' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="invite-expiration-hours" className="mb-1 block text-sm font-semibold text-slate-700">Expiração de Convite</label>
            <select
              id="invite-expiration-hours"
              className="input"
              value={String(securityPrefs.invite_expiration_hours || 168)}
              onChange={(event) => updateSecurityPreference('invite_expiration_hours', Number(event.target.value))}
            >
              <option value="24">24 horas</option>
              <option value="48">48 horas</option>
              <option value="168">7 dias</option>
              <option value="720">30 dias</option>
            </select>
          </div>
          <ToggleField
            checked={Boolean(securityPrefs.require_dual_approval)}
            description="Requer aprovação de outro Admin"
            label="Aprovação em duas etapas"
            onChange={(checked) => updateSecurityPreference('require_dual_approval', checked)}
            title="Aprovação em Duas Etapas"
          />
          <ToggleField
            checked={Boolean(securityPrefs.external_api_enabled)}
            description="Permite geração de tokens"
            label="Acesso à API externo"
            onChange={(checked) => updateSecurityPreference('external_api_enabled', checked)}
            title="Acesso à API Externa"
          />
        </div>
      )}

      {detailTab === 'security' && (
        <div className="space-y-3">
          <ToggleField
            checked={Boolean(securityPrefs.require_admin_2fa)}
            description="Exigir 2FA para todos os membros administrativos"
            label="Autenticação de dois fatores"
            onChange={(checked) => updateSecurityPreference('require_admin_2fa', checked)}
            title="Autenticação de Dois Fatores"
          />
          <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Sessão com timeout</p>
              <p className="text-xs text-slate-500">Encerrar sessão após inatividade</p>
            </div>
            <select
              className="input max-w-[140px]"
              value={String(securityPrefs.session_timeout_minutes || 60)}
              onChange={(event) => updateSecurityPreference('session_timeout_minutes', Number(event.target.value))}
            >
              <option value="30">30 minutos</option>
              <option value="60">1 hora</option>
              <option value="240">4 horas</option>
              <option value="480">8 horas</option>
            </select>
          </div>
        </div>
      )}

      {detailTab === 'notifications' && (
        <div className="space-y-3">
          <StaticToggleField
            description="Enviar alertas de permissão por e-mail"
            label="Notificar por e-mail"
            title="Notificar por e-mail"
          />
          <StaticToggleField
            description="Admin recebe alerta quando role é alterado"
            label="Notificar admin em mudanças"
            title="Notificar admin em mudanças"
          />
        </div>
      )}
    </Card>
  )
}