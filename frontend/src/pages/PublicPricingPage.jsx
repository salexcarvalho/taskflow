import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const PLANS = [
  {
    code: 'free',
    name: 'Free',
    monthly: 0,
    annual: 0,
    badge: null,
    highlight: false,
    buttonLabel: 'Começar grátis',
    description: 'Para quem está começando e quer explorar o TaskFlow sem compromisso.',
    features: [
      '1 workspace',
      '5 membros',
      '1 GB de storage',
      'Boards básicos',
      'Até 50 tarefas',
    ],
    absent: [
      'Relatórios avançados',
      'Integrações',
      'RBAC avançado',
    ],
  },
  {
    code: 'pro',
    name: 'Pro',
    monthly: 49,
    annual: 470,
    badge: 'Mais popular',
    highlight: true,
    buttonLabel: 'Assinar Pro',
    description: 'Para times que precisam de mais poder, colaboração e integrações.',
    features: [
      '3 workspaces',
      '25 membros',
      '10 GB de storage',
      'Boards ilimitados',
      'Relatórios avançados',
      'Integrações',
    ],
    absent: [
      'RBAC avançado',
      'Acesso à API',
    ],
  },
  {
    code: 'business',
    name: 'Business',
    monthly: 149,
    annual: 1430,
    badge: null,
    highlight: false,
    buttonLabel: 'Assinar Business',
    description: 'Para organizações que precisam de controle granular e escalabilidade.',
    features: [
      '10 workspaces',
      '100 membros',
      '50 GB de storage',
      'RBAC avançado',
      'Acesso à API',
      'SSO / SAML',
      'Suporte prioritário',
    ],
    absent: [],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    monthly: null,
    annual: null,
    badge: null,
    highlight: false,
    buttonLabel: 'Falar com vendas',
    description: 'Solução sob medida com SLA dedicado, onboarding e suporte 24/7.',
    features: [
      'Workspaces ilimitados',
      'Membros ilimitados',
      'Storage ilimitado',
      'SLA dedicado',
      'Onboarding customizado',
      'Contrato enterprise',
      'Suporte 24/7',
    ],
    absent: [],
  },
]

const FAQ = [
  {
    q: 'Posso mudar de plano a qualquer momento?',
    a: 'Sim. Você pode fazer upgrade ou downgrade a qualquer hora. O valor é calculado proporcionalmente ao período restante.',
  },
  {
    q: 'O plano Free expira?',
    a: 'Não. O Free é para sempre, sem cartão de crédito. Você só migra quando quiser mais recursos.',
  },
  {
    q: 'Como funciona o pagamento anual?',
    a: 'O valor anual é cobrado uma única vez com desconto de ~20% em relação ao mensal. O acesso é renovado no aniversário.',
  },
  {
    q: 'Existe período de teste nos planos pagos?',
    a: 'Sim. Os planos Pro e Business incluem 14 dias de trial gratuito, sem cartão de crédito.',
  },
  {
    q: 'O que acontece se eu exceder os limites?',
    a: 'Você receberá um aviso antes. Nenhuma tarefa é apagada — você precisará fazer upgrade para continuar criando novos itens.',
  },
]

function CheckIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  )
}

function CrossIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  )
}

function PriceDisplay({ plan, annual }) {
  if (plan.monthly === null) {
    return (
      <div className="mt-3 mb-1">
        <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>Sob consulta</span>
      </div>
    )
  }
  if (plan.monthly === 0) {
    return (
      <div className="mt-3 mb-1">
        <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>Grátis</span>
        <span className="ml-2 text-sm" style={{ color: '#566161' }}>para sempre</span>
      </div>
    )
  }
  if (annual) {
    const monthlyFromAnnual = Math.round(plan.annual / 12)
    const discount = Math.round(100 - (plan.annual / (plan.monthly * 12)) * 100)
    return (
      <div className="mt-3 mb-1">
        <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>
          R$ {monthlyFromAnnual}
        </span>
        <span className="text-sm ml-1" style={{ color: '#566161' }}>/mês</span>
        <p className="mt-1 text-xs" style={{ color: '#566161' }}>
          Cobrado R$ {plan.annual}/ano —{' '}
          <span className="font-bold" style={{ color: '#1b6969' }}>{discount}% off</span>
        </p>
      </div>
    )
  }
  return (
    <div className="mt-3 mb-1">
      <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>
        R$ {plan.monthly}
      </span>
      <span className="text-sm ml-1" style={{ color: '#566161' }}>/mês</span>
      <p className="mt-1 text-xs" style={{ color: '#566161' }}>Cobrado mensalmente</p>
    </div>
  )
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div
      className="rounded-xl p-5 cursor-pointer transition-all"
      style={{ background: open ? '#ffffff' : '#f6faf9', border: '1px solid #d9e5e4' }}
      onClick={() => setOpen(v => !v)}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="font-semibold text-sm" style={{ color: '#2a3434' }}>{q}</p>
        <span
          className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-transform"
          style={{ background: '#d9e5e4', color: '#1b6969', transform: open ? 'rotate(45deg)' : 'none' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
        </span>
      </div>
      {open && (
        <p className="mt-3 text-sm leading-relaxed" style={{ color: '#566161' }}>{a}</p>
      )}
    </div>
  )
}

export default function PublicPricingPage() {
  const [annual, setAnnual] = useState(false)
  const navigate = useNavigate()

  const handleSelect = (plan) => {
    if (plan.code === 'enterprise') {
      window.open('mailto:vendas@taskflow.com?subject=Enterprise%20Plan', '_blank', 'noopener,noreferrer')
      return
    }
    navigate('/register')
  }

  return (
    <div className="flex flex-col min-h-screen" style={{ background: '#f6faf9', color: '#2a3434' }}>

      {/* ── Navbar ── */}
      <header className="sticky top-0 z-50 flex items-center justify-between px-6 lg:px-16 py-4" style={{ background: 'rgba(246,250,249,0.92)', backdropFilter: 'blur(12px)', borderBottom: '1px solid #d9e5e4' }}>
        <Link to="/" className="flex items-center gap-3 no-underline">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.18" />
              <path d="M8 12c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M12 8v1M12 15v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <span className="font-heading text-xl font-extrabold tracking-tight" style={{ color: '#1b6969' }}>TaskFlow</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          <a href="#planos" className="text-sm font-semibold" style={{ color: '#1b6969' }}>Planos</a>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="px-4 py-2 rounded-full text-sm font-bold transition-colors hover:opacity-70"
            style={{ color: '#1b6969' }}
          >
            Entrar
          </Link>
          <Link
            to="/register"
            className="px-5 py-2 rounded-full text-sm font-bold transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 4px 14px rgba(27,105,105,0.3)' }}
          >
            Começar grátis
          </Link>
        </div>
      </header>

      <main>

        {/* ── Hero ── */}
        <section className="pt-20 pb-10 px-6 text-center">
          <span
            className="inline-block px-4 py-1 rounded-full border text-xs font-semibold uppercase tracking-widest mb-5"
            style={{ background: 'rgba(27,105,105,0.07)', borderColor: 'rgba(27,105,105,0.2)', color: '#1b6969' }}
          >
            Preços simples e transparentes
          </span>
          <h1 className="font-heading text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight mb-4" style={{ color: '#2a3434' }}>
            Cresça no seu ritmo.
            <br />
            <span style={{ color: '#1b6969' }}>Pague pelo que usa.</span>
          </h1>
          <p className="text-lg max-w-xl mx-auto" style={{ color: '#566161' }}>
            Comece gratuitamente e faça upgrade quando precisar. Sem surpresas, sem letras miúdas.
          </p>

          {/* Toggle mensal / anual */}
          <div className="mt-8 inline-flex items-center gap-1 p-1 rounded-full" style={{ background: '#d9e5e4' }}>
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className="px-5 py-2 rounded-full text-sm font-bold transition-all"
              style={!annual
                ? { background: '#1b6969', color: '#e0fffe', boxShadow: '0 4px 12px rgba(27,105,105,0.3)' }
                : { background: 'transparent', color: '#566161' }}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className="px-5 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-2"
              style={annual
                ? { background: '#1b6969', color: '#e0fffe', boxShadow: '0 4px 12px rgba(27,105,105,0.3)' }
                : { background: 'transparent', color: '#566161' }}
            >
              Anual
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase"
                style={{ background: annual ? 'rgba(168,239,238,0.3)' : '#1b6969', color: annual ? '#e0fffe' : '#e0fffe' }}
              >
                -20%
              </span>
            </button>
          </div>
        </section>

        {/* ── Cards de planos ── */}
        <section id="planos" className="px-6 lg:px-16 pb-16">
          <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {PLANS.map((plan) => (
              <div
                key={plan.code}
                className="relative flex flex-col rounded-2xl p-7 transition-all"
                style={plan.highlight
                  ? {
                      background: '#1b6969',
                      boxShadow: '0 20px 48px rgba(27,105,105,0.28)',
                      border: '2px solid #025d5d',
                    }
                  : {
                      background: '#ffffff',
                      border: '1px solid #d9e5e4',
                      boxShadow: '0 4px 16px rgba(42,52,52,0.05)',
                    }}
              >
                {plan.badge && (
                  <span
                    className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest whitespace-nowrap"
                    style={{ background: '#a8efee', color: '#025d5d' }}
                  >
                    {plan.badge}
                  </span>
                )}

                <h2
                  className="font-heading text-lg font-extrabold tracking-tight"
                  style={{ color: plan.highlight ? '#e0fffe' : '#2a3434' }}
                >
                  {plan.name}
                </h2>

                <PriceDisplay
                  plan={{
                    ...plan,
                    // override colors for highlight card
                  }}
                  annual={annual}
                />

                <p
                  className="mt-1 text-xs leading-relaxed mb-5"
                  style={{ color: plan.highlight ? 'rgba(224,255,254,0.7)' : '#566161' }}
                >
                  {plan.description}
                </p>

                <button
                  type="button"
                  onClick={() => handleSelect(plan)}
                  className="w-full py-3 rounded-full text-sm font-bold transition-all hover:opacity-90 active:scale-[0.98] mb-6"
                  style={plan.highlight
                    ? { background: '#a8efee', color: '#025d5d' }
                    : { background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 6px 18px rgba(27,105,105,0.25)' }}
                >
                  {plan.buttonLabel}
                </button>

                <div
                  className="w-full h-px mb-5"
                  style={{ background: plan.highlight ? 'rgba(168,239,238,0.25)' : '#d9e5e4' }}
                />

                <ul className="space-y-2.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <span style={{ color: plan.highlight ? '#a8efee' : '#1b6969', marginTop: '1px' }}>
                        <CheckIcon />
                      </span>
                      <span style={{ color: plan.highlight ? 'rgba(224,255,254,0.9)' : '#2a3434' }}>{f}</span>
                    </li>
                  ))}
                  {plan.absent.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <span style={{ color: plan.highlight ? 'rgba(168,239,238,0.35)' : '#d9e5e4', marginTop: '1px' }}>
                        <CrossIcon />
                      </span>
                      <span style={{ color: plan.highlight ? 'rgba(224,255,254,0.35)' : '#b0bfbf' }}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* ── Social proof ── */}
        <section className="py-16 px-6" style={{ background: '#ffffff', borderTop: '1px solid #d9e5e4', borderBottom: '1px solid #d9e5e4' }}>
          <div className="max-w-4xl mx-auto text-center">
            <p className="text-sm font-bold uppercase tracking-widest mb-10" style={{ color: '#566161' }}>Quem já usa o TaskFlow</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { name: 'Ana Lima', role: 'Product Manager', company: 'Startup SaaS', text: 'Mudou completamente como o meu time prioriza e entrega. A visão de kanban com focus mode é incrível.' },
                { name: 'Carlos Mota', role: 'CTO', company: 'Agência Digital', text: 'Migramos do Jira em 2 semanas. A curva de aprendizado é muito menor e o desempenho é sensacional.' },
                { name: 'Beatriz Souza', role: 'Designer UX', company: 'Consultoria', text: 'O modo foco me ajuda a entrar em estado de flow de verdade. Recomendo para qualquer criativo.' },
              ].map(({ name, role, company, text }) => (
                <div key={name} className="rounded-2xl p-6 text-left" style={{ background: '#f6faf9', border: '1px solid #d9e5e4' }}>
                  <p className="text-sm leading-relaxed mb-5" style={{ color: '#566161' }}>"{text}"</p>
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center font-heading font-extrabold text-sm"
                      style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}
                    >
                      {name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-bold" style={{ color: '#2a3434' }}>{name}</p>
                      <p className="text-xs" style={{ color: '#566161' }}>{role} · {company}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="py-20 px-6 lg:px-16">
          <div className="max-w-2xl mx-auto">
            <p className="text-sm font-bold uppercase tracking-widest mb-3 text-center" style={{ color: '#566161' }}>FAQ</p>
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-center mb-10" style={{ color: '#2a3434' }}>
              Perguntas frequentes
            </h2>
            <div className="space-y-3">
              {FAQ.map((item) => (
                <FaqItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA final ── */}
        <section className="py-20 px-6 text-center" style={{ background: '#1b6969' }}>
          <div className="max-w-xl mx-auto">
            <h2 className="font-heading text-4xl font-extrabold tracking-tight mb-4" style={{ color: '#e0fffe' }}>
              Pronto para começar?
            </h2>
            <p className="text-lg mb-10" style={{ color: 'rgba(224,255,254,0.75)' }}>
              Crie sua conta grátis agora e veja na prática por que times escolhem o TaskFlow.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/register"
                className="px-8 py-4 rounded-full font-bold text-base transition-all hover:opacity-90 active:scale-[0.98]"
                style={{ background: '#a8efee', color: '#025d5d', boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}
              >
                Criar conta grátis
              </Link>
              <a
                href="mailto:vendas@taskflow.com?subject=Demo%20TaskFlow"
                className="px-8 py-4 rounded-full font-bold text-base transition-all hover:opacity-80"
                style={{ border: '1px solid rgba(168,239,238,0.4)', color: '#e0fffe' }}
              >
                Solicitar demo
              </a>
            </div>
          </div>
        </section>

      </main>

      {/* ── Footer ── */}
      <footer className="px-6 lg:px-16 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm" style={{ background: '#f6faf9', borderTop: '1px solid #d9e5e4', color: '#566161' }}>
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#1b6969,#025d5d)', color: '#e0fffe' }}>
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.18" />
              <path d="M8 12c0-2.21 1.79-4 4-4s4 1.79 4 4-1.79 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M12 8v1M12 15v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <span className="font-heading font-bold" style={{ color: '#1b6969' }}>TaskFlow</span>
          <span style={{ color: '#d9e5e4' }}>·</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
        <div className="flex items-center gap-6">
          <Link to="/privacy" className="hover:underline" style={{ color: 'inherit' }}>Privacidade</Link>
          <Link to="/terms" className="hover:underline" style={{ color: 'inherit' }}>Termos</Link>
          <a href="mailto:suporte@taskflow.com" className="hover:underline" style={{ color: 'inherit' }}>Suporte</a>
        </div>
      </footer>

    </div>
  )
}
