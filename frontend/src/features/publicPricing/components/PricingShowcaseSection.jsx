import dashboardShot from '../../../../tmp-test-screenshots/03-dashboard-brand.png'
import sidebarShot from '../../../../tmp-test-screenshots/04-sidebar-brand.png'
import adminShot from '../../../../tmp-test-screenshots/05-admin-brand-settings.png'
import stripeShot from '../../../../tmp-test-screenshots/07-stripe-checkout.png'

const SHOWCASE_ITEMS = [
  {
    title: 'Dashboard executivo',
    desc: 'Resumo operacional com foco, progresso, prioridades e sinais úteis para o dia a dia do time.',
    image: dashboardShot,
  },
  {
    title: 'Operação centralizada',
    desc: 'Sidebar e navegação pensadas para concentrar boards, projetos, billing, relatórios e settings em um só sistema.',
    image: sidebarShot,
  },
  {
    title: 'Admin e settings',
    desc: 'Branding, IA, preferências, membros e controles da operação em uma camada administrativa clara.',
    image: adminShot,
  },
  {
    title: 'Planos Stripe-ready',
    desc: 'Estrutura pronta para cobrança, upgrade e assinatura com uma experiência comercial mais próxima de um SaaS maduro.',
    image: stripeShot,
  },
]

export default function PricingShowcaseSection({ systemName }) {
  return (
    <section id="produto" className="px-6 py-20 lg:px-16" style={{ background: '#ffffff', borderTop: '1px solid #d9e5e4' }}>
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.28em]" style={{ color: '#566161' }}>Telas reais do produto</p>
          <h2 className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>
            Veja como o {systemName} organiza a operação na prática
          </h2>
          <p className="mt-4 text-base leading-relaxed" style={{ color: '#566161' }}>
            Sem mock genérico. A página usa capturas reais do produto para mostrar dashboard, administração, navegação operacional e estrutura comercial.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {SHOWCASE_ITEMS.map((item) => (
            <article
              key={item.title}
              className="overflow-hidden rounded-[28px]"
              style={{ background: '#f6faf9', border: '1px solid #d9e5e4', boxShadow: '0 18px 48px rgba(22,34,34,0.08)' }}
            >
              <div className="border-b p-4" style={{ borderColor: '#d9e5e4' }}>
                <img src={item.image} alt={item.title} className="h-auto w-full rounded-2xl object-cover" />
              </div>
              <div className="p-6">
                <h3 className="font-heading text-xl font-extrabold" style={{ color: '#2a3434' }}>{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: '#566161' }}>{item.desc}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}