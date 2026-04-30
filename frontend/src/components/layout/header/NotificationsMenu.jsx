import { BellIcon, MoonIcon } from '../layoutIcons'

export default function NotificationsMenu({
  inQuietHours,
  markAllReadMutation,
  markReadMutation,
  notificationRef,
  notifications,
  notificationsEnabled,
  notificationsOpen,
  onToggleNotifications,
  unreadCount,
}) {
  if (inQuietHours) {
    return (
      <div className="relative" title="Horário de silêncio ativo">
        <button
          type="button"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400"
          aria-label="Notificações silenciadas"
          disabled
        >
          <MoonIcon className="h-5 w-5" />
        </button>
      </div>
    )
  }

  if (!notificationsEnabled) return null

  return (
    <div className="relative" ref={notificationRef}>
      <button
        type="button"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-[color:var(--bg-soft)] hover:text-slate-900"
        onClick={onToggleNotifications}
        aria-label="Notificações"
      >
        <BellIcon className="h-5 w-5" />
        {unreadCount > 0 ? (
          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[color:var(--color-danger)] text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {notificationsOpen ? (
        <div className="dialog-panel absolute right-0 z-50 mt-2 w-[22rem] p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Notificações</p>
            <button
              type="button"
              className="text-xs font-semibold text-slate-500 hover:text-slate-700"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending || unreadCount === 0}
            >
              Marcar todas como lidas
            </button>
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                Nenhuma notificação neste workspace.
              </p>
            ) : (
              notifications.map((item) => (
                <article
                  key={item.id}
                  className={`rounded-lg border px-3 py-2 ${
                    item.is_read ? 'border-slate-200 bg-white' : 'border-cyan-200 bg-cyan-50'
                  }`}
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    {item.is_read ? null : (
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-cyan-700 hover:text-cyan-800"
                        onClick={() => markReadMutation.mutate(item.id)}
                        disabled={markReadMutation.isPending}
                      >
                        Marcar lida
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{item.message}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {new Date(item.created_at).toLocaleString('pt-BR')}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}