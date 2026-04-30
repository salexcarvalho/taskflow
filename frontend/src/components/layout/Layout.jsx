import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useBrand } from '../../context/BrandContext'
import { useUI } from '../../context/UIContext'
import SupportWidget from '../ui/SupportWidget'
import Header from './Header'
import Sidebar from './Sidebar'

export default function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const { user, logout, workspaces, activeWorkspaceId, setActiveWorkspaceId, bootstrap, requiresBootstrapOnboarding } = useAuth()
  const { favorites, preferences, theme, toggleTheme, getWorkspaceBranding, getWorkspaceLogo } = useUI()
  const brand = useBrand()
  const location = useLocation()

  const focusCleanMode = useMemo(() => {
    if (!location.pathname.startsWith('/focus')) return false
    const params = new URLSearchParams(location.search || '')
    return params.get('clean') === '1'
  }, [location.pathname, location.search])

  const focusHideSidebar = useMemo(() => {
    if (!location.pathname.startsWith('/focus')) return false
    const params = new URLSearchParams(location.search || '')
    return params.get('hideSidebar') === '1'
  }, [location.pathname, location.search])

  const sidebarHidden = focusCleanMode || focusHideSidebar
  const headerHidden = focusCleanMode

  const activeWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  )

  const workspaceBranding = getWorkspaceBranding(activeWorkspaceId)
  const systemName = brand.systemName
  const brandName = workspaceBranding?.systemName || workspaceBranding?.name || activeWorkspace?.name || systemName
  const brandLogo = brand.logoUrl || getWorkspaceLogo(activeWorkspaceId, theme)

  const contentPaddingClass = sidebarHidden ? '' : (collapsed ? 'md:pl-20' : 'md:pl-64')
  const focusExpanded = focusCleanMode || focusHideSidebar
  const mainClass = focusExpanded
    ? 'w-full flex-1 px-3 py-3 sm:px-6 sm:py-6'
    : 'mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8'

  return (
    <div className="min-h-screen bg-transparent">
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo
      </a>

      <div className="flex min-h-screen">
        {!sidebarHidden ? (
          <Sidebar
            activeWorkspaceId={activeWorkspaceId}
            brandLogo={brandLogo}
            brandName={brandName}
            collapsed={collapsed}
            favorites={favorites}
            location={location}
            setActiveWorkspaceId={setActiveWorkspaceId}
            setCollapsed={setCollapsed}
            systemName={systemName}
            workspaces={workspaces}
          />
        ) : null}

        <div className={`flex min-h-screen flex-1 flex-col ${contentPaddingClass}`}>
          {!headerHidden ? (
            <Header
              activeWorkspaceId={activeWorkspaceId}
              bootstrap={bootstrap}
              focusCleanMode={focusCleanMode}
              location={location}
              logout={logout}
              preferences={preferences}
              requiresBootstrapOnboarding={requiresBootstrapOnboarding}
              setActiveWorkspaceId={setActiveWorkspaceId}
              theme={theme}
              toggleTheme={toggleTheme}
              user={user}
              workspaces={workspaces}
            />
          ) : null}

          <main id="main-content" className={mainClass}>
            {children}
          </main>
        </div>
      </div>
      {!focusCleanMode && <SupportWidget />}
    </div>
  )
}