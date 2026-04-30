import { Link } from 'react-router-dom'

export default function PricingHeroSection({ annual, heroImage, onAnnualChange, productCategory, systemName }) {
  const monthlyToggleStyle = annual
    ? { background: 'transparent', color: '#566161' }
    : { background: '#1b6969', color: '#e0fffe', boxShadow: '0 4px 12px rgba(27,105,105,0.3)' }
  const annualToggleStyle = annual
    ? { background: '#1b6969', color: '#e0fffe', boxShadow: '0 4px 12px rgba(27,105,105,0.3)' }
    : { background: 'transparent', color: '#566161' }
  const annualBadgeStyle = {
    background: annual ? 'rgba(168,239,238,0.3)' : '#1b6969',
    color: '#e0fffe',
  }

  return (
    <section className="overflow-hidden px-6 pb-16 pt-14 lg:px-16 lg:pb-20 lg:pt-20" style={{ background: 'radial-gradient(circle at top, rgba(168,239,238,0.28), transparent 36%), #f6faf9' }}>
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <span
            className="inline-flex rounded-full border px-4 py-1 text-xs font-semibold uppercase tracking-[0.22em]"
            style={{ background: 'rgba(27,105,105,0.07)', borderColor: 'rgba(27,105,105,0.18)', color: '#1b6969' }}
          >
            {productCategory}
          </span>

          <h1 className="mt-6 font-heading text-5xl font-extrabold tracking-tight lg:text-7xl" style={{ color: '#112120', lineHeight: 0.96 }}>
            Menos operação manual.
            <br />
            <span style={{ color: '#1b6969' }}>Mais execução inteligente.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-lg leading-relaxed lg:text-xl" style={{ color: '#566161' }}>
            {systemName} reúne IA operacional, tarefas, foco, workspaces e governança em um só sistema para equipes que precisam entregar com mais velocidade e menos caos.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-full px-7 py-3.5 text-sm font-bold transition-all hover:opacity-90 active:scale-[0.98]"
              style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 10px 28px rgba(27,105,105,0.25)' }}
            >
              Começar grátis
            </Link>
            <a
              href="#produto"
              className="inline-flex items-center justify-center rounded-full px-7 py-3.5 text-sm font-bold transition-all hover:opacity-80"
              style={{ border: '1px solid rgba(27,105,105,0.22)', color: '#1b6969', background: '#ffffff' }}
            >
              Ver telas reais
            </a>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 text-sm font-semibold" style={{ color: '#2a3434' }}>
            <span className="rounded-full px-4 py-2" style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}>Workspaces e RBAC</span>
            <span className="rounded-full px-4 py-2" style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}>Modo foco integrado</span>
            <span className="rounded-full px-4 py-2" style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}>OpenRouter com budget</span>
          </div>

          <div className="mt-10 inline-flex items-center gap-1 rounded-full p-1" style={{ background: '#d9e5e4' }}>
            <button
              type="button"
              onClick={() => onAnnualChange(false)}
              className="rounded-full px-5 py-2 text-sm font-bold transition-all"
              style={monthlyToggleStyle}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => onAnnualChange(true)}
              className="flex items-center rounded-full px-5 py-2 text-sm font-bold transition-all"
              style={annualToggleStyle}
            >
              Anual
              <span
                className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest"
                style={annualBadgeStyle}
              >
                20% off
              </span>
            </button>
          </div>
        </div>

        <div className="relative">
          <div
            className="absolute -left-4 -top-4 hidden h-24 w-24 rounded-full blur-3xl lg:block"
            style={{ background: 'rgba(27,105,105,0.22)' }}
          />
          <div
            className="relative overflow-hidden rounded-[32px] p-3"
            style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.9), rgba(230,247,246,0.86))', border: '1px solid rgba(27,105,105,0.12)', boxShadow: '0 28px 80px rgba(19,34,34,0.14)' }}
          >
            <img src={heroImage} alt={`${systemName} dashboard`} className="h-auto w-full rounded-[24px] object-cover" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <div className="rounded-2xl px-4 py-3" style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: '#566161' }}>IA</p>
              <p className="mt-1 text-sm font-extrabold" style={{ color: '#2a3434' }}>Next action</p>
            </div>
            <div className="rounded-2xl px-4 py-3" style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: '#566161' }}>Ops</p>
              <p className="mt-1 text-sm font-extrabold" style={{ color: '#2a3434' }}>Workspaces</p>
            </div>
            <div className="rounded-2xl px-4 py-3" style={{ background: '#ffffff', border: '1px solid #d9e5e4' }}>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: '#566161' }}>Foco</p>
              <p className="mt-1 text-sm font-extrabold" style={{ color: '#2a3434' }}>Deep work</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}