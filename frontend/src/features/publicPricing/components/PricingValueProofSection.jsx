import { VALUE_PROOF_ITEMS } from '../constants/content'

export default function PricingValueProofSection({ systemName }) {
  return (
    <section className="px-6 py-20 lg:px-16" style={{ background: '#0f2322' }}>
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.28em]" style={{ color: 'rgba(224,255,254,0.65)' }}>Prova de valor</p>
          <h2 className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: '#e0fffe' }}>
            O {systemName} foi desenhado para gerar ganho operacional, não só mais uma interface bonita
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {VALUE_PROOF_ITEMS.map((item) => (
            <article
              key={item.title}
              className="rounded-[28px] p-7"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(168,239,238,0.16)' }}
            >
              <h3 className="font-heading text-2xl font-extrabold" style={{ color: '#a8efee' }}>{item.title}</h3>
              <p className="mt-4 text-sm leading-relaxed" style={{ color: 'rgba(224,255,254,0.78)' }}>{item.desc}</p>
            </article>
          ))}
        </div>

        <div
          className="mt-8 rounded-[28px] px-6 py-5 text-sm leading-relaxed lg:px-8"
          style={{ background: 'rgba(168,239,238,0.08)', border: '1px solid rgba(168,239,238,0.16)', color: '#e0fffe' }}
        >
          Base real do produto: workspaces multi-tenant, RBAC por recurso, IA útil com OpenRouter, dashboard executivo, modo foco, budgets de IA e billing estrutural por plano.
        </div>
      </div>
    </section>
  )
}