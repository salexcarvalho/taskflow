import { Card } from '../../../components/ui'
import { useUI } from '../../../context/UIContext'
import { formatSystemVersion, getSystemName, getSystemVersion } from '../../../lib/branding'

export default function AboutTab({ activeWorkspaceId }) {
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