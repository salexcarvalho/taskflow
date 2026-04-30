import { Button, Card } from '../../../components/ui'
import { getAnnualDiscount } from '../../../lib/planCatalog'

const PLAN_HIGHLIGHTS = {
  free: { color: 'bg-slate-100 text-slate-600', badge: 'FREE' },
  pro: { color: 'bg-[color:var(--color-primary-light)] text-[color:var(--color-primary-dark)]', badge: 'PRO ⭐' },
  business: { color: 'bg-blue-100 text-blue-700', badge: 'BUSINESS' },
  enterprise: { color: 'bg-purple-100 text-purple-700', badge: 'ENTERPRISE' },
}

function DraftTextField({ className = '', field, label, onChange, planCode, type = 'text', value, ...props }) {
  return (
    <label className={`text-sm text-slate-600 ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type={type}
        className="input"
        value={value}
        onChange={(event) => onChange(planCode, field, event.target.value)}
        {...props}
      />
    </label>
  )
}

function DraftTextareaField({ className = '', field, label, minHeight = 'min-h-24', onChange, planCode, value }) {
  return (
    <label className={`text-sm text-slate-600 ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <textarea className={`input ${minHeight} resize-y py-3`} value={value} onChange={(event) => onChange(planCode, field, event.target.value)} />
    </label>
  )
}

export default function AdminPlanCard({ draft, isSaving, onDraftChange, onSave, plan }) {
  const highlight = PLAN_HIGHLIGHTS[String(plan.code || '').toLowerCase()] || PLAN_HIGHLIGHTS.free
  const annualDiscount = getAnnualDiscount(plan)
  const canSave = draft.name.trim().length > 0 && !isSaving
  const availabilityClassName = plan.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
  const availabilityLabel = plan.is_active ? 'Ativo' : 'Oculto'
  const planBadgeLabel = highlight.badge ?? plan.name.toUpperCase()
  let priceLabel = `R$ ${plan.monthly_price_brl}/mês`

  if (plan.monthly_price_brl == null) {
    priceLabel = 'Sob consulta'
  } else if (plan.monthly_price_brl === 0) {
    priceLabel = 'Grátis'
  }

  return (
    <Card className="flex flex-col">
      <div className="mb-3 flex items-center justify-between">
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${highlight.color}`}>{planBadgeLabel}</span>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${availabilityClassName}`}>{availabilityLabel}</span>
          {plan.contact_sales ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">Vendas</span>
          ) : null}
        </div>
      </div>

      <h3 className="text-xl font-heading font-bold text-slate-900">{plan.name}</h3>
      {plan.description ? <p className="mt-1 text-sm text-slate-500">{plan.description}</p> : null}
      <p className="mt-1 text-2xl font-heading font-bold text-slate-900">{priceLabel}</p>
      {annualDiscount !== null ? <p className="text-xs text-slate-500">ou R$ {plan.annual_price_brl}/ano (-{annualDiscount}%)</p> : null}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DraftTextField field="name" label="Nome" onChange={onDraftChange} planCode={plan.code} value={draft.name} />
        <DraftTextField field="badge" label="Badge" onChange={onDraftChange} planCode={plan.code} value={draft.badge} />
        <DraftTextareaField className="sm:col-span-2" field="description" label="Descrição" onChange={onDraftChange} planCode={plan.code} value={draft.description} />
        <DraftTextField field="monthly_price_brl" label="Preço mensal" min="0" onChange={onDraftChange} planCode={plan.code} step="0.01" type="number" value={draft.monthly_price_brl} />
        <DraftTextField field="annual_price_brl" label="Preço anual" min="0" onChange={onDraftChange} planCode={plan.code} step="0.01" type="number" value={draft.annual_price_brl} />
        <DraftTextField field="max_workspaces" label="Workspaces" min="0" onChange={onDraftChange} planCode={plan.code} type="number" value={draft.max_workspaces} />
        <DraftTextField field="max_members" label="Membros" min="0" onChange={onDraftChange} planCode={plan.code} type="number" value={draft.max_members} />
        <DraftTextField field="storage_gb" label="Storage (GB)" min="0" onChange={onDraftChange} planCode={plan.code} type="number" value={draft.storage_gb} />
        <DraftTextField field="button_label" label="Botão" onChange={onDraftChange} planCode={plan.code} value={draft.button_label} />
        <DraftTextField className="sm:col-span-2" field="stripe_price_id" label="Stripe price ID" onChange={onDraftChange} placeholder="price_..." planCode={plan.code} value={draft.stripe_price_id} />
        <DraftTextareaField className="sm:col-span-2" field="features" label="Features" minHeight="min-h-28" onChange={onDraftChange} planCode={plan.code} value={draft.features} />
        <DraftTextareaField className="sm:col-span-2" field="absent_features" label="Itens ausentes" onChange={onDraftChange} planCode={plan.code} value={draft.absent_features} />
        <DraftTextField field="sort_order" label="Ordem" min="0" onChange={onDraftChange} planCode={plan.code} type="number" value={draft.sort_order} />
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={Boolean(draft.highlight)} onChange={(event) => onDraftChange(plan.code, 'highlight', event.target.checked)} />
            <span>Destacar plano</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={Boolean(draft.contact_sales)} onChange={(event) => onDraftChange(plan.code, 'contact_sales', event.target.checked)} />
            <span>Contato com vendas</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={Boolean(draft.is_active)} onChange={(event) => onDraftChange(plan.code, 'is_active', event.target.checked)} />
            <span>Plano ativo</span>
          </label>
        </div>
      </div>

      <ul className="mt-4 flex-1 space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        {plan.features.map((feature) => (
          <li key={`${plan.code}-${feature}`} className="flex items-center gap-1.5 text-sm text-slate-600">
            <span className="text-[color:var(--color-primary-dark)]">✓</span> {feature}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">Salvar aqui atualiza o catálogo usado nas telas pública e de onboarding.</p>
        <Button size="sm" onClick={() => onSave(plan.code)} disabled={!canSave}>
          {isSaving ? 'Salvando...' : 'Salvar plano'}
        </Button>
      </div>
    </Card>
  )
}