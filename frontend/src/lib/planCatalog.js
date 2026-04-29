const DEFAULT_PLAN_ORDER = ['free', 'pro', 'business', 'enterprise']

const DEFAULT_PLAN_CATALOG = {
  free: {
    code: 'free',
    name: 'Free',
    description: 'Para quem está começando e quer explorar o TaskFlow sem compromisso.',
    monthly_price_brl: 0,
    annual_price_brl: 0,
    max_workspaces: 1,
    max_members: 5,
    storage_gb: 1,
    badge: null,
    button_label: 'Começar grátis',
    stripe_price_id: null,
    highlight: false,
    contact_sales: false,
    is_active: true,
    sort_order: 0,
    features: ['1 workspace', '5 membros', '1 GB de storage', 'Boards básicos', 'Até 50 tarefas'],
    absent_features: ['Relatórios avançados', 'Integrações', 'RBAC avançado'],
  },
  pro: {
    code: 'pro',
    name: 'Pro',
    description: 'Para times que precisam de mais poder, colaboração e integrações.',
    monthly_price_brl: 49,
    annual_price_brl: 470,
    max_workspaces: 3,
    max_members: 25,
    storage_gb: 10,
    badge: 'Mais popular',
    button_label: 'Assinar Pro',
    stripe_price_id: null,
    highlight: true,
    contact_sales: false,
    is_active: true,
    sort_order: 1,
    features: ['3 workspaces', '25 membros', '10 GB de storage', 'Boards ilimitados', 'Relatórios avançados', 'Integrações'],
    absent_features: ['RBAC avançado', 'Acesso à API'],
  },
  business: {
    code: 'business',
    name: 'Business',
    description: 'Para organizações que precisam de controle granular e escalabilidade.',
    monthly_price_brl: 149,
    annual_price_brl: 1430,
    max_workspaces: 10,
    max_members: 100,
    storage_gb: 50,
    badge: null,
    button_label: 'Assinar Business',
    stripe_price_id: null,
    highlight: false,
    contact_sales: false,
    is_active: true,
    sort_order: 2,
    features: ['10 workspaces', '100 membros', '50 GB de storage', 'RBAC avançado', 'Acesso à API', 'SSO / SAML', 'Suporte prioritário'],
    absent_features: [],
  },
  enterprise: {
    code: 'enterprise',
    name: 'Enterprise',
    description: 'Solução sob medida com SLA dedicado, onboarding e suporte 24/7.',
    monthly_price_brl: null,
    annual_price_brl: null,
    max_workspaces: null,
    max_members: null,
    storage_gb: null,
    badge: null,
    button_label: 'Falar com vendas',
    stripe_price_id: null,
    highlight: false,
    contact_sales: true,
    is_active: true,
    sort_order: 3,
    features: ['Workspaces ilimitados', 'Membros ilimitados', 'Storage ilimitado', 'SLA dedicado', 'Onboarding customizado', 'Contrato enterprise', 'Suporte 24/7'],
    absent_features: [],
  },
}

const normalizeText = (value) => {
  const text = String(value ?? '').trim()
  return text.length > 0 ? text : null
}

const normalizeNullableNumber = (value) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const normalizeBoolean = (value, fallback = false) => {
  if (value === null || value === undefined) return fallback
  return Boolean(value)
}

const normalizeFeatureList = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean)
  }
  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean)
  }
  return []
}

const getDefaultPlan = (code) => {
  const normalizedCode = String(code ?? '').trim().toLowerCase()
  return DEFAULT_PLAN_CATALOG[normalizedCode] || {
    code: normalizedCode,
    name: normalizedCode.toUpperCase() || 'Plano',
    description: null,
    monthly_price_brl: null,
    annual_price_brl: null,
    max_workspaces: null,
    max_members: null,
    storage_gb: null,
    badge: null,
    button_label: 'Selecionar plano',
    stripe_price_id: null,
    highlight: false,
    contact_sales: false,
    is_active: true,
    sort_order: Number.MAX_SAFE_INTEGER,
    features: ['Plano disponível no catálogo, sem metadados detalhados.'],
    absent_features: [],
  }
}

export function normalizePlanCatalog(payload, options = {}) {
  const includeInactive = options.includeInactive || false
  let rawPlans = []

  if (Array.isArray(payload)) {
    rawPlans = payload
  } else if (Array.isArray(payload?.plans)) {
    rawPlans = payload.plans
  }

  return rawPlans
    .map((plan) => (typeof plan === 'string' ? { code: plan } : plan))
    .map((plan) => {
      const defaults = getDefaultPlan(plan?.code)

      return {
        ...defaults,
        ...plan,
        code: String(plan?.code ?? defaults.code).trim().toLowerCase(),
        name: normalizeText(plan?.name) || defaults.name,
        description: normalizeText(plan?.description) || defaults.description,
        monthly_price_brl:
          plan?.monthly_price_brl === 0 ? 0 : normalizeNullableNumber(plan?.monthly_price_brl) ?? defaults.monthly_price_brl,
        annual_price_brl:
          plan?.annual_price_brl === 0 ? 0 : normalizeNullableNumber(plan?.annual_price_brl) ?? defaults.annual_price_brl,
        max_workspaces: normalizeNullableNumber(plan?.max_workspaces) ?? defaults.max_workspaces,
        max_members: normalizeNullableNumber(plan?.max_members) ?? defaults.max_members,
        storage_gb: normalizeNullableNumber(plan?.storage_gb) ?? defaults.storage_gb,
        badge: normalizeText(plan?.badge) || defaults.badge,
        button_label: normalizeText(plan?.button_label) || defaults.button_label,
        stripe_price_id: normalizeText(plan?.stripe_price_id) || defaults.stripe_price_id,
        highlight: normalizeBoolean(plan?.highlight, defaults.highlight),
        contact_sales: normalizeBoolean(plan?.contact_sales, defaults.contact_sales),
        is_active: normalizeBoolean(plan?.is_active, defaults.is_active),
        sort_order: normalizeNullableNumber(plan?.sort_order) ?? defaults.sort_order,
        features: normalizeFeatureList(plan?.features).length > 0 ? normalizeFeatureList(plan?.features) : defaults.features,
        absent_features: normalizeFeatureList(plan?.absent_features),
      }
    })
    .filter((plan) => includeInactive || plan.is_active)
    .sort((left, right) => {
      const orderDelta = (left.sort_order ?? Number.MAX_SAFE_INTEGER) - (right.sort_order ?? Number.MAX_SAFE_INTEGER)
      if (orderDelta !== 0) return orderDelta

      const leftOrder = DEFAULT_PLAN_ORDER.indexOf(left.code)
      const rightOrder = DEFAULT_PLAN_ORDER.indexOf(right.code)
      const normalizedLeft = leftOrder === -1 ? Number.MAX_SAFE_INTEGER : leftOrder
      const normalizedRight = rightOrder === -1 ? Number.MAX_SAFE_INTEGER : rightOrder
      if (normalizedLeft !== normalizedRight) return normalizedLeft - normalizedRight

      return left.code.localeCompare(right.code)
    })
}

export function buildPlanDraft(plan) {
  return {
    name: plan.name || '',
    description: plan.description || '',
    monthly_price_brl: plan.monthly_price_brl ?? '',
    annual_price_brl: plan.annual_price_brl ?? '',
    max_workspaces: plan.max_workspaces ?? '',
    max_members: plan.max_members ?? '',
    storage_gb: plan.storage_gb ?? '',
    badge: plan.badge || '',
    button_label: plan.button_label || '',
    stripe_price_id: plan.stripe_price_id || '',
    highlight: Boolean(plan.highlight),
    contact_sales: Boolean(plan.contact_sales),
    is_active: Boolean(plan.is_active),
    sort_order: plan.sort_order ?? 0,
    features: Array.isArray(plan.features) ? plan.features.join('\n') : '',
    absent_features: Array.isArray(plan.absent_features) ? plan.absent_features.join('\n') : '',
  }
}

export function buildPlanUpdatePayload(draft) {
  return {
    name: String(draft?.name ?? '').trim(),
    description: normalizeText(draft?.description),
    monthly_price_brl: normalizeNullableNumber(draft?.monthly_price_brl),
    annual_price_brl: normalizeNullableNumber(draft?.annual_price_brl),
    max_workspaces: normalizeNullableNumber(draft?.max_workspaces),
    max_members: normalizeNullableNumber(draft?.max_members),
    storage_gb: normalizeNullableNumber(draft?.storage_gb),
    badge: normalizeText(draft?.badge),
    button_label: normalizeText(draft?.button_label),
    stripe_price_id: normalizeText(draft?.stripe_price_id),
    highlight: Boolean(draft?.highlight),
    contact_sales: Boolean(draft?.contact_sales),
    is_active: Boolean(draft?.is_active),
    sort_order: normalizeNullableNumber(draft?.sort_order) ?? 0,
    features: normalizeFeatureList(draft?.features),
    absent_features: normalizeFeatureList(draft?.absent_features),
  }
}

export function getAnnualDiscount(plan) {
  const monthlyPrice = plan?.monthly_price_brl
  const annualPrice = plan?.annual_price_brl

  if (monthlyPrice == null || annualPrice == null) return null
  if (monthlyPrice <= 0 || annualPrice <= 0) return null

  return Math.round(100 - (annualPrice / (monthlyPrice * 12)) * 100)
}