import PricingPlanCard from './PricingPlanCard'

export default function PricingPlansSection({ annual, onSelect, plans, plansQuery, systemName }) {
  return (
    <section id="planos" className="px-6 py-16 lg:px-16 pb-16">
      <div className="mx-auto mb-10 max-w-3xl text-center">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.28em]" style={{ color: '#566161' }}>Planos Stripe-ready</p>
        <h2 className="font-heading text-4xl font-extrabold tracking-tight" style={{ color: '#2a3434' }}>
          Escolha o plano certo para operar com o {systemName}
        </h2>
        <p className="mt-4 text-base leading-relaxed" style={{ color: '#566161' }}>
          Comece no Free, evolua para Pro e Business quando a operação exigir mais governança, volume e capacidade de execução.
        </p>
      </div>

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
          <PricingPlanCard
            key={plan.code}
            annual={annual}
            onSelect={onSelect}
            plan={plan}
            systemName={systemName}
          />
        ))}
      </div>

      {!plansQuery.isLoading && !plansQuery.isError && plans.length === 0 ? (
        <div className="mx-auto mt-5 max-w-6xl rounded-2xl border px-4 py-3 text-sm" style={{ borderColor: '#d9e5e4', background: '#ffffff', color: '#566161' }}>
          Nenhum plano ativo disponível no catálogo atual.
        </div>
      ) : null}
    </section>
  )
}