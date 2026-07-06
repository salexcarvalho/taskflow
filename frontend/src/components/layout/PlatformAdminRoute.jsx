import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Card } from '../ui'

export default function PlatformAdminRoute() {
  const { user, platformRole } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (platformRole !== 'super_admin') {
    return (
      <Card soft className="mx-auto mt-10 max-w-lg text-center">
        <h1 className="text-xl font-heading font-bold text-slate-900">Acesso restrito</h1>
        <p className="mt-2 text-sm text-slate-500">
          Esta área é exclusiva para administradores da plataforma.
        </p>
      </Card>
    )
  }

  return <Outlet />
}
