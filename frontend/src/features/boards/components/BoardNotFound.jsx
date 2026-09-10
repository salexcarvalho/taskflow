import { Link } from 'react-router-dom'
import { ArrowLeftIcon, Card } from '../../../components/ui'

export default function BoardNotFound() {
  return (
    <Card className="text-center">
      <h1 className="text-xl font-heading font-semibold text-slate-900">Board não encontrado</h1>
      <p className="mt-2 text-slate-500">Verifique o link ou retorne para a visão geral.</p>
      <div className="mt-4">
        <Link to="/boards" className="btn btn-secondary btn-icon" aria-label="Voltar aos boards">
          <ArrowLeftIcon className="h-4 w-4" />
        </Link>
      </div>
    </Card>
  )
}