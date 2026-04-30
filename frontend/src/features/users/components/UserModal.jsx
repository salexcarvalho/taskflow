import { useForm } from 'react-hook-form'
import { Button } from '../../../components/ui'
import { ROLE_LABELS } from '../constants/usersDisplay'
import { getAvatarColor, getMemberName } from '../utils/usersDisplay'

export default function UserModal({ user, roles, onClose, onSave }) {
  const { register, handleSubmit } = useForm({
    defaultValues: {
      role: user?.role === 'owner' ? 'admin' : (user?.role || 'member'),
      status: user?.status || 'active',
    },
  })

  const name = getMemberName(user)
  const initials = name.slice(0, 2).toUpperCase()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-md" role="dialog" aria-modal="true">
      <div className="dialog-panel w-full max-w-sm overflow-hidden">
        <div className="flex items-center gap-4 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4">
          <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${getAvatarColor(name)}`}>
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-500">{user?.user_email}</p>
          </div>
          <button type="button" onClick={onClose} className="ml-auto task-icon-button" aria-label="Fechar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit(onSave)} className="flex flex-col gap-4 p-6">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Papel no workspace</label>
            <select className="input" {...register('role')}>
              {roles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role] || role}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Status</label>
            <select className="input" {...register('status')}>
              <option value="active">Ativo</option>
              <option value="suspended">Suspenso</option>
              <option value="removed">Removido</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit">Salvar alterações</Button>
          </div>
        </form>
      </div>
    </div>
  )
}