import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/layout/Layout'
import PlatformAdminRoute from './components/layout/PlatformAdminRoute'

const BoardsPage = lazy(() => import('./pages/BoardsPage'))
const BoardPage = lazy(() => import('./pages/BoardPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const LogsAuditPage = lazy(() => import('./pages/LogsAuditPage'))
const TasksPage = lazy(() => import('./pages/TasksPage'))
const TestScenariosPage = lazy(() => import('./pages/TestScenariosPage'))
const FocusPage = lazy(() => import('./pages/FocusPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'))
const ClientsPage = lazy(() => import('./pages/ClientsPage'))
const UsersPage = lazy(() => import('./pages/UsersPage'))
const PermissionsPage = lazy(() => import('./pages/PermissionsPage'))
const BillingPage = lazy(() => import('./pages/BillingPage'))
const AdminPlansPage = lazy(() => import('./pages/AdminPlansPage'))
const AdminContentPage = lazy(() => import('./pages/AdminContentPage'))
const AdminLegalPage = lazy(() => import('./pages/AdminLegalPage'))
const OnboardingPlansPage = lazy(() => import('./pages/OnboardingPlansPage'))
const PublicPricingPage = lazy(() => import('./pages/PublicPricingPage'))
const PublicLegalPage = lazy(() => import('./pages/PublicLegalPage'))

function PageFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center" aria-live="polite">
      <output className="h-10 w-10 animate-spin rounded-full border-4 border-slate-300 border-t-cyan-600" aria-label="Carregando página" />
    </div>
  )
}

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
    <Suspense fallback={<PageFallback />}>
      <Routes>
      <Route path="/" element={<PublicPricingPage />} />
      <Route path="/privacy" element={<PublicLegalPage />} />
      <Route path="/terms" element={<PublicLegalPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/boards" element={<BoardsPage />} />
        <Route path="/board" element={<Navigate to="/boards" replace />} />
        <Route path="/board/:id" element={<BoardPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/testing" element={<TestScenariosPage />} />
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
    </Suspense>
  )
}
