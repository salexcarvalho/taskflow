import { getFeatureItems } from '../constants/content'

function FeatureIcon({ icon }) {
  if (icon === 'kanban') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
        <rect x="3" y="4" width="5" height="16" /><rect x="10" y="8" width="5" height="12" /><rect x="17" y="6" width="4" height="14" />
      </svg>
    )
  }

  if (icon === 'focus') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" />
      </svg>
    )
  }

  if (icon === 'ai') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
        <path d="M12 2a4 4 0 0 1 4 4c0 1.5-.8 2.8-2 3.5V11h-4V9.5A4 4 0 0 1 8 6a4 4 0 0 1 4-4z" /><path d="M10 11v2l-2 3h8l-2-3v-2" /><path d="M9 17v1a3 3 0 0 0 6 0v-1" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
      <path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20v-3" />
    </svg>
  )
}

export default function PricingFeaturesSection({ systemName }) {
  const featureItems = getFeatureItems(systemName)

  return (
    <section id="diferenciais" className="px-6 py-20 lg:px-16" style={{ background: '#ffffff', borderTop: '1px solid #d9e5e4', borderBottom: '1px solid #d9e5e4' }}>
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <p className="text-sm font-bold uppercase tracking-widest mb-3" style={{ color: '#566161' }}>Por que escolher {systemName}?</p>
          <h2 className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>
            Uma plataforma {systemName} feita para virar operação
          </h2>
          <p className="mt-4 text-base max-w-xl mx-auto" style={{ color: '#566161' }}>
            Do planejamento à execução, {systemName} une IA, foco, governança e billing em uma experiência mais direta para times e operações.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-5">
          {featureItems.map(({ title, desc, icon }) => (
            <div key={title} className="rounded-[28px] p-6" style={{ background: '#f6faf9', border: '1px solid #d9e5e4', boxShadow: '0 10px 32px rgba(22,34,34,0.04)' }}>
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                style={{ background: 'rgba(27,105,105,0.1)', color: '#1b6969' }}
              >
                <FeatureIcon icon={icon} />
              </div>
              <h3 className="font-heading text-base font-extrabold mb-2" style={{ color: '#2a3434' }}>{title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: '#566161' }}>{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}