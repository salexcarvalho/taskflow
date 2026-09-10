function PriceDisplay({ plan }) {
  if (plan.monthly_price_brl === null) {
    return <p className="mt-2 text-3xl font-heading font-bold text-slate-900">Sob consulta</p>
  }

  if (plan.monthly_price_brl === 0) {
    return <p className="mt-2 text-3xl font-heading font-bold text-slate-900">Grátis</p>
  }

  return (
    <>
      <p className="mt-2 text-3xl font-heading font-bold text-slate-900">
        R$ {plan.monthly_price_brl}<span className="text-base font-medium text-slate-500">/mês</span>
      </p>
      <p className="text-xs text-slate-500">Cobrado mensalmente</p>
    </>
  )
}

export default function OnboardingPlanCard({ checkoutPending, disabled, onSelect, plan }) {
  const color = plan.highlight
    ? 'border-[color:var(--color-primary-dark)] ring-2 ring-[color:var(--color-primary-dark)]'
    : plan.contact_sales
      ? 'border-amber-300 bg-amber-50/40'
      : 'border-slate-200'
  const badgeClassName = plan.highlight
    ? 'bg-[color:var(--color-primary-dark)] text-white'
    : plan.contact_sales
      ? 'bg-amber-100 text-amber-700'
      : 'bg-slate-100 text-slate-600'
  const buttonClassName = plan.code === 'pro'
    ? 'bg-[color:var(--color-primary-dark)] text-white hover:opacity-90'
    : plan.contact_sales
      ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
      : 'border border-[color:var(--border)] bg-[color:var(--bg-surface)] text-slate-700 hover:bg-[color:var(--bg-soft)]'
  const buttonLabel = checkoutPending && plan.code !== 'free' ? 'Processando...' : plan.button_label

  return (
    <div className={`interactive-lift relative flex flex-col rounded-xl border-2 bg-[color:var(--bg-surface)] p-6 shadow-sm transition-shadow hover:shadow-md ${color}`}>
      {plan.badge || plan.contact_sales ? (
        <span className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap ${badgeClassName}`}>
          {plan.badge || 'Vendas'}
        </span>
      ) : null}
      <h2 className="text-lg font-heading font-bold text-slate-900">{plan.name}</h2>
      <PriceDisplay plan={plan} />

      {plan.description ? <p className="mt-2 text-sm leading-relaxed text-slate-500">{plan.description}</p> : null}

      <ul className="mt-5 flex-1 space-y-2">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm text-slate-600">
            <span className="mt-0.5 shrink-0 text-[color:var(--color-primary-dark)]">✓</span>
            {feature}
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect(plan)}
        className={`mt-6 w-full rounded-lg py-2.5 text-sm font-semibold transition-colors ${buttonClassName}`}
      >
        {buttonLabel}
      </button>
    </div>
  )
}