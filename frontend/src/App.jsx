import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/layout/Layout'
import PlatformAdminRoute from './components/layout/PlatformAdminRoute'
import BoardsPage from './pages/BoardsPage'
import BoardPage from './pages/BoardPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ReportsPage from './pages/ReportsPage'
import SettingsPage from './pages/SettingsPage'
import LogsAuditPage from './pages/LogsAuditPage'
import TasksPage from './pages/TasksPage'
import FocusPage from './pages/FocusPage'
import AccountPage from './pages/AccountPage'
import RegisterPage from './pages/RegisterPage'
import ProjectsPage from './pages/ProjectsPage'
import ClientsPage from './pages/ClientsPage'
import UsersPage from './pages/UsersPage'
import PermissionsPage from './pages/PermissionsPage'
import BillingPage from './pages/BillingPage'
import AdminPlansPage from './pages/AdminPlansPage'
import AdminContentPage from './pages/AdminContentPage'
import AdminLegalPage from './pages/AdminLegalPage'
import OnboardingPlansPage from './pages/OnboardingPlansPage'
import PublicPricingPage from './pages/PublicPricingPage'
import PublicLegalPage from './pages/PublicLegalPage'

export function ProtectedLayout() {
  const { user, loading, requiresBootstrapOnboarding } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" aria-live="polite">
        <output
          className="h-10 w-10 animate-spin rounded-full border-4 border-slate-300 border-t-cyan-600"
          aria-label="Carregando aplicação"
        />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (requiresBootstrapOnboarding && location.pathname !== '/onboarding/plans') {
    return <Navigate to="/onboarding/plans?new=1&source=bootstrap" replace />
  }

  return (
    <Layout>
      <Outlet />
    </Layout>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicPricingPage />} />
      <Route path="/privacy" element={<PublicLegalPage />} />
      <Route path="/terms" element={<PublicLegalPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/boards" element={<BoardsPage />} />
        <Route path="/board" element={<Navigate to="/boards" replace />} />
        <Route path="/board/:id" element={<BoardPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/planning" element={<Navigate to="/projects" replace />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/focus" element={<FocusPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/logs-auditoria" element={<LogsAuditPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/permissions" element={<PermissionsPage />} />
        <Route path="/billing" element={<BillingPage />} />
        <Route element={<PlatformAdminRoute />}>
          <Route path="/admin/plans" element={<AdminPlansPage />} />
          <Route path="/admin/content" element={<AdminContentPage />} />
          <Route path="/admin/legal" element={<AdminLegalPage />} />
        </Route>
        <Route path="/onboarding/plans" element={<OnboardingPlansPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
