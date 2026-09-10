import { Badge, Button, Card } from '../../../components/ui'
import { planDateFormatter, statusLabel, statusTone } from '../constants/planningDisplay'

function PlanCard({ deleteMutation, isFavorite, onDeletePlan, onToggleFavorite, plan }) {
  const progress = Math.min(100, Math.max(0, Math.round(plan.progress || 0)))

  return (
    <Card className="interactive-lift flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-heading font-semibold text-slate-900">{plan.title}</h2>
          {plan.description ? (
            <p className="mt-1 line-clamp-3 text-sm text-slate-600">{plan.description}</p>
          ) : (
            <p className="mt-1 text-sm text-slate-400">Sem descrição.</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(plan)}
          className="text-slate-300 hover:text-amber-500"
          aria-label="Favoritar plano"
        >
          {isFavorite('plan', plan.id) ? '★' : '☆'}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <Badge className={statusTone[plan.status] || statusTone.draft}>{statusLabel[plan.status] || plan.status}</Badge>
        <span className="tabular-nums text-sm font-semibold text-slate-700">{progress}%</span>
      </div>

      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-teal-700" style={{ width: `${progress}%` }} aria-hidden="true" />
      </div>

      {plan.start_date && plan.end_date ? (
        <p className="mt-3 text-sm text-slate-600">
          {planDateFormatter.format(new Date(plan.start_date))} - {planDateFormatter.format(new Date(plan.end_date))}
        </p>
      ) : (
        <p className="mt-3 text-sm text-slate-400">Período não definido.</p>
      )}

      <div className="mt-4 flex justify-end">
        <Button
          type="button"
          onClick={() => onDeletePlan(plan.id, plan.title)}
          disabled={deleteMutation.isPending}
          variant="ghost"
          className="border border-rose-200 text-rose-700 hover:bg-rose-50"
        >
          Excluir
        </Button>
      </div>
    </Card>
  )
}

export default function PlansGrid({ deleteMutation, isFavorite, isLoading, onDeletePlan, onToggleFavorite, plans }) {
  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando planos...</p>
      </Card>
    )
  }

  if (plans.length === 0) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">Nenhum plano criado.</p>
        <p className="mt-1 text-sm text-slate-500">Comece adicionando objetivos e janela de execução.</p>
      </Card>
    )
  }

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Planos cadastrados">
      {plans.map((plan) => (
        <PlanCard
          key={plan.id}
          deleteMutation={deleteMutation}
          isFavorite={isFavorite}
          onDeletePlan={onDeletePlan}
          onToggleFavorite={onToggleFavorite}
          plan={plan}
        />
      ))}
    </section>
  )
}