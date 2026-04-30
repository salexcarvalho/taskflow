import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as notificationsApi from '../../api/notifications'
import Breadcrumbs from './Breadcrumbs'
import MobileNavigation from './MobileNavigation'
import BootstrapBanners from './header/BootstrapBanners'
import NotificationsMenu from './header/NotificationsMenu'
import ProfileMenu from './header/ProfileMenu'
import { isInQuietHours } from './layoutUtils'

export default function Header({
  activeWorkspaceId,
  bootstrap,
  focusCleanMode,
  location,
  logout,
  preferences,
  requiresBootstrapOnboarding,
  setActiveWorkspaceId,
  theme,
  toggleTheme,
  user,
  workspaces,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const notificationRef = useRef(null)
  const profileMenuRef = useRef(null)
  const queryClient = useQueryClient()

  const { data: notifPrefs } = useQuery({
    queryKey: ['notifications', 'prefs', activeWorkspaceId],
    queryFn: () => notificationsApi.getNotificationPreferences(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 60000,
  })

  const inQuietHours = useMemo(
    () => isInQuietHours(notifPrefs?.quiet_hours_start, notifPrefs?.quiet_hours_end),
    [notifPrefs?.quiet_hours_start, notifPrefs?.quiet_hours_end]
  )

  const notificationsEnabled = preferences.notificationsEnabled !== false && !inQuietHours

  const { data: notificationsData } = useQuery({
    queryKey: ['notifications', 'header', activeWorkspaceId],
    queryFn: () => notificationsApi.getNotifications(activeWorkspaceId, { limit: 8 }),
    enabled: Boolean(activeWorkspaceId && notificationsEnabled),
    refetchInterval: 30000,
  })

  const markReadMutation = useMutation({
    mutationFn: (notificationId) => notificationsApi.markNotificationRead(notificationId, activeWorkspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'header', activeWorkspaceId] })
    },
  })

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllNotificationsRead(activeWorkspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', 'header', activeWorkspaceId] })
    },
  })

  const notifications = notificationsData?.items || []
  const unreadCount = notificationsData?.unread_count || 0

  useEffect(() => {
    function handleClickOutside(event) {
      if (!notificationRef.current?.contains(event.target)) {
        setNotificationsOpen(false)
      }
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setMobileMenuOpen(false)
    setNotificationsOpen(false)
    setProfileMenuOpen(false)
  }, [location.pathname])

  return (
    <header className="sticky top-0 z-30 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/76 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3 mt-4">
          <button
            type="button"
            className="rounded-xl border border-[color:var(--border)] px-3 py-2 text-sm font-semibold text-slate-700 md:hidden"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            Menu
          </button>
          {!focusCleanMode ? (
            <div className="min-w-0 overflow-hidden">
              <Breadcrumbs pathname={location.pathname} className="mb-0 whitespace-nowrap" />
            </div>
          ) : null}
        </div>

        <div className="relative hidden w-full max-w-xs flex-none lg:block">
          <input
            type="search"
            className="input h-10 w-full rounded-xl border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-3 text-sm shadow-none"
            placeholder="Pesquisar tarefas, projetos..."
            aria-label="Pesquisar"
          />
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <NotificationsMenu
            inQuietHours={inQuietHours}
            markAllReadMutation={markAllReadMutation}
            markReadMutation={markReadMutation}
            notificationRef={notificationRef}
            notifications={notifications}
            notificationsEnabled={notificationsEnabled}
            notificationsOpen={notificationsOpen}
            onToggleNotifications={() => {
              setProfileMenuOpen(false)
              setNotificationsOpen((prev) => !prev)
            }}
            unreadCount={unreadCount}
          />

          <ProfileMenu
            logout={() => {
              setProfileMenuOpen(false)
              logout()
            }}
            onToggleProfileMenu={() => {
              setNotificationsOpen(false)
              setProfileMenuOpen((prev) => !prev)
            }}
            profileMenuOpen={profileMenuOpen}
            profileMenuRef={profileMenuRef}
            theme={theme}
            toggleTheme={() => {
              toggleTheme()
              setProfileMenuOpen(false)
            }}
            user={user}
          />
        </div>
      </div>

      <BootstrapBanners bootstrap={bootstrap} requiresBootstrapOnboarding={requiresBootstrapOnboarding} />

      {mobileMenuOpen ? (
        <MobileNavigation
          activeWorkspaceId={activeWorkspaceId}
          location={location}
          setActiveWorkspaceId={setActiveWorkspaceId}
          setMobileMenuOpen={setMobileMenuOpen}
          workspaces={workspaces}
        />
      ) : null}
    </header>
  )
}