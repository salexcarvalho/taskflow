import { Button, Card } from '../../../components/ui'

export default function PlanningHero({ planCount, onCreatePlan }) {
  return (
    <Card soft className="page-hero flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Roadmap tático</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Planejamento</h1>
        <p className="text-slate-600">
          <span className="tabular-nums font-semibold">{planCount}</span> planos estratégicos registrados.
        </p>
      </div>

      <Button type="button" onClick={onCreatePlan}>
        + Novo plano
      </Button>
    </Card>
  )
}