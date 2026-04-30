import { HOW_IT_WORKS_STEPS } from '../constants/content'

export default function PricingHowItWorksSection() {
  return (
    <section id="como-funciona" className="px-6 py-20 lg:px-16" style={{ background: '#eef6f5', borderTop: '1px solid #d9e5e4' }}>
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.28em]" style={{ color: '#566161' }}>Como funciona</p>
          <h2 className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>
            Três passos para sair da operação manual
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-[28px] p-7"
              style={{ background: '#ffffff', border: '1px solid #d9e5e4', boxShadow: '0 10px 32px rgba(22,34,34,0.06)' }}
            >
              <div
                className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl font-heading text-lg font-extrabold"
                style={{ background: '#1b6969', color: '#e0fffe' }}
              >
                {item.step}
              </div>
              <h3 className="font-heading text-xl font-extrabold" style={{ color: '#2a3434' }}>{item.title}</h3>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: '#566161' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}