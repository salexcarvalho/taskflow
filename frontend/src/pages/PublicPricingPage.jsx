import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import * as billingApi from '../api/billing'
import { getAnnualDiscount, normalizePlanCatalog } from '../lib/planCatalog'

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

function PriceDisplay({ plan, annual, inverted }) {
  if (plan.monthly_price_brl === null) {
    return (
      <div className="mt-3 mb-1">
        <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>Sob consulta</span>
      </div>
    )
  }
  if (plan.monthly_price_brl === 0) {
    return (
      <div className="mt-3 mb-1">
        <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>Grátis</span>
        <span className="ml-2 text-sm" style={{ color: '#566161' }}>para sempre</span>
      </div>
    )
  }
  if (annual) {
    const monthlyFromAnnual = Math.round(plan.annual_price_brl / 12)
    const discount = getAnnualDiscount(plan)
    return (
      <div className="mt-3 mb-1">
        <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>
          R$ {monthlyFromAnnual}
        </span>
        <span className="text-sm ml-1" style={{ color: '#566161' }}>/mês</span>
        <p className="mt-1 text-xs" style={{ color: '#566161' }}>
          Cobrado R$ {plan.annual_price_brl}/ano —{' '}
          <span className="font-bold" style={{ color: '#1b6969' }}>{discount}% off</span>
        </p>
      </div>
    )
  }
  return (
    <div className="mt-3 mb-1">
      <span className="font-heading text-3xl font-extrabold" style={{ color: '#2a3434' }}>
        R$ {plan.monthly_price_brl}
      </span>
      <span className="text-sm ml-1" style={{ color: inverted ? '#ffffff' : '#566161' }}>/mês</span>
      <p className="mt-1 text-xs" style={{ color: inverted ? '#ffffff' : '#566161' }}>Cobrado mensalmente</p>
    </div>
  )
}

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        background: '#ffffff',
        border: `1px solid ${open ? '#1b6969' : '#d9e5e4'}`,
        boxShadow: open ? '0 4px 20px rgba(27,105,105,0.10)' : '0 1px 4px rgba(42,52,52,0.04)',
        transition: 'border-color 200ms, box-shadow 200ms',
      }}
    >
      <button
        type="button"
        className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer hover:bg-[#f6faf9] transition-colors duration-150"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="font-semibold text-base leading-snug" style={{ color: '#2a3434' }}>{q}</span>
        <span
          className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200"
          style={{
            background: open ? '#1b6969' : '#d9e5e4',
            color: open ? '#e0fffe' : '#1b6969',
            transform: open ? 'rotate(45deg)' : 'rotate(0deg)',
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
        </span>
      </button>
      <div
        className="overflow-hidden"
        style={{
          maxHeight: open ? '20rem' : '0',
          transition: 'max-height 300ms ease-in-out',
        }}
      >
        <p className="px-6 pb-5 text-sm leading-relaxed" style={{ color: '#566161' }}>{a}</p>
      </div>
    </div>
  )
}

export default function PublicPricingPage() {
  const [annual, setAnnual] = useState(false)
  const navigate = useNavigate()
  const plansQuery = useQuery({
    queryKey: ['billing', 'public-plans'],
    queryFn: billingApi.getPlans,
  })

  const plans = useMemo(() => normalizePlanCatalog(plansQuery.data), [plansQuery.data])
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

  const handleSelect = (plan) => {
    if (plan.contact_sales || plan.monthly_price_brl == null) {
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
            Sistema de gestão de tarefas
          </span>
          <h1 className="font-heading text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight mb-4" style={{ color: '#2a3434' }}>
            Organize melhor.
            <br />
            <span style={{ color: '#1b6969' }}>Execute com foco.</span>
          </h1>
          <p className="text-lg max-w-xl mx-auto" style={{ color: '#566161' }}>
            TaskFlow centraliza tarefas, kanban, modo foco e insights de IA em um único fluxo — para times que entregam mais com menos ruído.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/register"
              className="px-7 py-3 rounded-full font-bold text-sm transition-all hover:opacity-90 active:scale-[0.98]"
              style={{ background: 'linear-gradient(90deg,#1b6969,#025d5d)', color: '#e0fffe', boxShadow: '0 6px 20px rgba(27,105,105,0.3)' }}
            >
              Começar grátis — sem cartão
            </Link>
            <a
              href="#planos"
              className="px-7 py-3 rounded-full font-bold text-sm transition-all hover:opacity-80"
              style={{ border: '1px solid rgba(27,105,105,0.3)', color: '#1b6969' }}
            >
              Ver planos e preços
            </a>
          </div>

          {/* Toggle mensal / anual */}
          <div className="mt-8 inline-flex items-center gap-1 p-1 rounded-full" style={{ background: '#d9e5e4' }}>
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className="px-5 py-2 rounded-full text-sm font-bold transition-all"
              style={monthlyToggleStyle}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className="px-5 py-2 rounded-full text-sm font-bold transition-all flex items-center"
              style={annualToggleStyle}
            >
              Anual
              <span
                className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase"
                style={annualBadgeStyle}
              >
                -20%
              </span>
            </button>
          </div>
        </section>

        {/* ── Features ── */}
        <section className="py-20 px-6 lg:px-16" style={{ background: '#ffffff', borderTop: '1px solid #d9e5e4', borderBottom: '1px solid #d9e5e4' }}>
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-14">
              <p className="text-sm font-bold uppercase tracking-widest mb-3" style={{ color: '#566161' }}>Tudo em um lugar</p>
              <h2 className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>
                Ferramentas que fazem diferença
              </h2>
              <p className="mt-4 text-base max-w-xl mx-auto" style={{ color: '#566161' }}>
                Do planejamento à entrega, TaskFlow cobre cada etapa do fluxo de trabalho do seu time.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: 'Kanban Visual',
                  desc: 'Arraste tarefas entre colunas personalizadas. Visão clara de tudo que está em andamento.',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                      <rect x="3" y="4" width="5" height="16" /><rect x="10" y="8" width="5" height="12" /><rect x="17" y="6" width="4" height="14" />
                    </svg>
                  ),
                },
                {
                  title: 'Modo Foco',
                  desc: 'Sessões de deep work com timer. Elimine distrações e entre em estado de flow real.',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" />
                    </svg>
                  ),
                },
                {
                  title: 'IA Integrada',
                  desc: 'Priorização inteligente, detecção de tarefas travadas e sugestão da próxima ação.',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                      <path d="M12 2a4 4 0 0 1 4 4c0 1.5-.8 2.8-2 3.5V11h-4V9.5A4 4 0 0 1 8 6a4 4 0 0 1 4-4z" /><path d="M10 11v2l-2 3h8l-2-3v-2" /><path d="M9 17v1a3 3 0 0 0 6 0v-1" />
                    </svg>
                  ),
                },
                {
                  title: 'Relatórios',
                  desc: 'Métricas de time, progresso por projeto e visibilidade total sobre entregas e atrasos.',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
                      <path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20v-3" />
                    </svg>
                  ),
                },
              ].map(({ title, desc, icon }) => (
                <div key={title} className="rounded-2xl p-6" style={{ background: '#f6faf9', border: '1px solid #d9e5e4' }}>
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                    style={{ background: 'rgba(27,105,105,0.1)', color: '#1b6969' }}
                  >
                    {icon}
                  </div>
                  <h3 className="font-heading text-base font-extrabold mb-2" style={{ color: '#2a3434' }}>{title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: '#566161' }}>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Cards de planos ── */}
        <section id="planos" className="px-6 py-16 lg:px-16 pb-16">
          {plansQuery.isError ? (
            <div className="mx-auto mb-5 max-w-6xl rounded-2xl border px-4 py-3 text-sm" style={{ borderColor: '#fecaca', background: '#fff1f2', color: '#be123c' }}>
              Não foi possível carregar o catálogo de planos agora. {plansQuery.error?.response?.data?.detail || plansQuery.error?.message || 'Erro inesperado.'}
            </div>
          ) : null}

          {plansQuery.isLoading ? (
            <p className="mx-auto mb-5 max-w-6xl text-sm" style={{ color: '#566161' }}>Carregando catálogo de planos...</p>
          ) : null}

          <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {plans.map((plan) => (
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
                  plan={plan}
                  annual={annual}
                  inverted={plan.highlight}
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
                  {plan.button_label}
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
                  {plan.absent_features.map((f) => (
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

          {!plansQuery.isLoading && !plansQuery.isError && plans.length === 0 ? (
            <div className="mx-auto mt-5 max-w-6xl rounded-2xl border px-4 py-3 text-sm" style={{ borderColor: '#d9e5e4', background: '#ffffff', color: '#566161' }}>
              Nenhum plano ativo disponível no catálogo atual.
            </div>
          ) : null}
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

            <div className="mt-10 rounded-2xl px-8 py-6 text-center" style={{ background: '#f0fafa', border: '1px solid #d9e5e4' }}>
              <p className="text-sm font-semibold mb-1" style={{ color: '#2a3434' }}>Ainda tem dúvidas?</p>
              <p className="text-sm mb-4" style={{ color: '#566161' }}>Nossa equipe responde em até 24h úteis.</p>
              <a
                href="mailto:suporte@taskflow.io"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold transition-all hover:opacity-80 cursor-pointer"
                style={{ background: '#1b6969', color: '#e0fffe' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
                Falar com suporte
              </a>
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
          <Link to="/terms" className="hover:underline" style={{ color: 'inherit' }}>Termos de Uso</Link>
          <a href="mailto:suporte@taskflow.io" className="hover:underline" style={{ color: 'inherit' }}>Suporte</a>
        </div>
      </footer>

    </div>
  )
}
