import { replaceSystemName } from '../../../lib/branding'
import { PriceDisplay, CheckIcon, CrossIcon } from './PricingPrimitives'

export default function PricingPlanCard({ annual, onSelect, plan, systemName }) {
  return (
    <div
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
      {plan.badge ? (
        <span
          className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest whitespace-nowrap"
          style={{ background: '#a8efee', color: '#025d5d' }}
        >
          {plan.badge}
        </span>
      ) : null}

      <h2
        className="font-heading text-lg font-extrabold tracking-tight"
        style={{ color: plan.highlight ? '#e0fffe' : '#2a3434' }}
      >
        {plan.name}
      </h2>

      <PriceDisplay plan={plan} annual={annual} inverted={plan.highlight} />

      <p
        className="mt-1 text-xs leading-relaxed mb-5"
        style={{ color: plan.highlight ? 'rgba(224,255,254,0.7)' : '#566161' }}
      >
        {replaceSystemName(plan.description, systemName)}
      </p>

      <button
        type="button"
        onClick={() => onSelect(plan)}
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
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5 text-sm">
            <span style={{ color: plan.highlight ? '#a8efee' : '#1b6969', marginTop: '1px' }}>
              <CheckIcon />
            </span>
            <span style={{ color: plan.highlight ? 'rgba(224,255,254,0.9)' : '#2a3434' }}>{feature}</span>
          </li>
        ))}
        {plan.absent_features.map((feature) => (
          <li key={feature} className="flex items-start gap-2.5 text-sm">
            <span style={{ color: plan.highlight ? 'rgba(168,239,238,0.35)' : '#d9e5e4', marginTop: '1px' }}>
              <CrossIcon />
            </span>
            <span style={{ color: plan.highlight ? 'rgba(224,255,254,0.35)' : '#b0bfbf' }}>{feature}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}