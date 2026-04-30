import { useState } from 'react'
import { getAnnualDiscount } from '../../../lib/planCatalog'

export function CheckIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  )
}

export function CrossIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  )
}

export function PriceDisplay({ plan, annual, inverted }) {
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

export function FaqItem({ q, a }) {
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
        onClick={() => setOpen((value) => !value)}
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