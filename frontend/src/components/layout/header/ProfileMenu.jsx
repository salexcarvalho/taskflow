import { Link } from 'react-router-dom'
import { Avatar } from '../../ui'
import {
  ChevronDownIcon,
  KeyIcon,
  LogoutIcon,
  MoonIcon,
  SettingsIcon,
  SunIcon,
  UserIcon,
} from '../layoutIcons'

export default function ProfileMenu({ logout, onToggleProfileMenu, profileMenuOpen, profileMenuRef, theme, toggleTheme, user }) {
  return (
    <div className="relative" ref={profileMenuRef}>
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--border)] px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
        onClick={onToggleProfileMenu}
        aria-label="Abrir menu do usuário"
      >
        <Avatar name={user?.name || 'Usuário'} size="sm" src={user?.avatar_url} />
        <span className="hidden max-w-[10rem] truncate sm:inline">{user?.name || 'Usuário'}</span>
        <ChevronDownIcon className="h-3.5 w-3.5" />
      </button>

      {profileMenuOpen ? (
        <div className="dialog-panel absolute right-0 z-50 mt-2 w-60 p-1.5">
          <Link
            to="/account?tab=profile"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
          >
            <UserIcon className="h-4 w-4" />
            Minha conta
          </Link>
          <Link
            to="/account?tab=security"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
          >
            <KeyIcon className="h-4 w-4" />
            Alterar senha
          </Link>
          <Link
            to="/settings"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
          >
            <SettingsIcon className="h-4 w-4" />
            Configurações
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-[color:var(--bg-soft)]"
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            {theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          </button>
          <div className="my-1 h-px bg-[color:var(--border)]" />
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
          >
            <LogoutIcon className="h-4 w-4" />
            Sair
          </button>
        </div>
      ) : null}
    </div>
  )
}