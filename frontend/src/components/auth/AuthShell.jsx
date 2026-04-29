import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../../context/AuthContext'
import { useUI } from '../../context/UIContext'
import TaskFlowIcon from '../ui/TaskFlowIcon'

function BrandMark({ src }) {
  if (src) {
    return <img src={src} alt="Logo" className="h-10 max-w-[9rem] rounded-lg object-contain" />
  }
  return <TaskFlowIcon size={40} />
}

export default function AuthShell({
  eyebrow,
  title,
  titleClassName,
  description,
  quote,
  quoteAuthor,
  children,
  maxWidth = 'max-w-lg',
}) {
  const { activeWorkspaceId } = useAuth()
  const { theme, getWorkspaceLogo, getWorkspaceBranding } = useUI()
  const logo = getWorkspaceLogo(activeWorkspaceId, theme)
  const logoOnDark = getWorkspaceLogo(activeWorkspaceId, 'light')
  const systemName = getWorkspaceBranding(activeWorkspaceId)?.systemName || 'TaskFlow'

  return (
    <div className="auth-shell text-[color:var(--text-primary)]">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="auth-side relative hidden px-12 py-14 lg:flex lg:flex-col lg:justify-between xl:px-16">
          <div className="relative z-10">
            <Link to="/" className="inline-flex items-center gap-3 text-[#ebfffd] no-underline">
              <BrandMark src={logo} />
              {!logo ? <span className="text-2xl font-heading font-bold tracking-tight">{systemName}</span> : null}
            </Link>
          </div>

          <div className="relative z-10 max-w-xl">
            <p className="mb-5 inline-flex rounded-full border border-[#c5f2ee66] bg-[#c5f2ee1f] px-4 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#dffffb]">
              Deep work system
            </p>
            <h1 className="text-balance text-5xl font-heading font-bold leading-tight tracking-[-0.03em] text-[#f0fffd] xl:text-6xl">
              Organize melhor. Execute com ritmo.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-[#ddf9f5]">
              {quote || 'Concentre tarefas, foco e métricas em um só fluxo para reduzir ruído e acelerar entregas.'}
            </p>
            {!quoteAuthor && logoOnDark ? (
              <img src={logoOnDark} alt={systemName} className="mt-4 h-7 object-contain opacity-80" />
            ) : (
              <p className="mt-4 text-sm font-semibold uppercase tracking-[0.12em] text-[#b7eeea]">
                {quoteAuthor || systemName}
              </p>
            )}
          </div>

          <div className="relative z-10 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#d1fbf6a8]">
            {logoOnDark
              ? <><img src={logoOnDark} alt={systemName} className="h-4 object-contain opacity-60" /><span>Ecossistema</span></>
              : <>Ecossistema {systemName}</>
            }
          </div>
        </aside>

        <section className="relative flex min-h-screen items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
          <div className={clsx('w-full', maxWidth)}>
            <div className="auth-form-card p-6 sm:p-8">
              <div className="mb-7 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {eyebrow ? (
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--color-primary-dark)]">
                      {eyebrow}
                    </p>
                  ) : null}
                  <h2 className={clsx('text-balance text-3xl font-heading font-bold text-[color:var(--text-primary)] sm:text-4xl', titleClassName)}>
                    {title}
                  </h2>
                  {description ? (
                    <p className="mt-2 text-pretty text-sm text-[color:var(--text-secondary)] sm:text-base">
                      {description}
                    </p>
                  ) : null}
                </div>
                <Link
                  to="/"
                  className="inline-flex shrink-0 items-center rounded-full border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[color:var(--text-secondary)] transition hover:bg-[color:var(--bg-soft)] hover:text-[color:var(--text-primary)]"
                >
                  Planos
                </Link>
              </div>

              {children}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
