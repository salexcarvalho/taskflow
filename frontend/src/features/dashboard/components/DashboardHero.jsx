import { Link } from 'react-router-dom'
import { Button, Card } from '../../../components/ui'

export default function DashboardHero() {
  return (
    <Card
      className="page-hero page-hero-tight dashboard-hero relative overflow-hidden border-transparent bg-gradient-to-r from-[color:var(--color-primary-dark)] via-[color:var(--color-primary)] to-[#2f7a7a] text-white"
      style={{
        background: 'linear-gradient(110deg, var(--color-primary-dark) 0%, var(--color-primary) 55%, #2f7a7a 100%)',
      }}
    >
      <div className="hero-decoration pointer-events-none absolute right-0 top-0 h-36 w-36 rounded-full bg-white/20 blur-2xl" aria-hidden="true" />
      <div className="hero-decoration pointer-events-none absolute bottom-0 left-0 h-24 w-24 rounded-full bg-white/10 blur-xl" aria-hidden="true" />

      <div className="relative max-w-3xl space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">Resumo da execução</p>
        <h1 className="text-3xl font-heading font-bold text-white">Painel de Controle</h1>
        <p className="max-w-2xl text-cyan-50/95">
          Priorize o que move resultado hoje: tarefas de prazo curto, foco contínuo e ações orientadas pela IA.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button as={Link} to="/tasks" className="bg-white text-[color:var(--color-primary-dark)] hover:bg-white/90">Ir para tarefas</Button>
          <Button as={Link} to="/focus" variant="secondary" className="border-white/30 bg-white/20 text-white hover:bg-white/30">
            Entrar em modo foco
          </Button>
          <Button as={Link} to="/reports" variant="ghost" className="border border-white/35 hover:bg-white/20" style={{ color: '#eefcfb' }}>
            Ver relatórios
          </Button>
        </div>
      </div>
    </Card>
  )
}