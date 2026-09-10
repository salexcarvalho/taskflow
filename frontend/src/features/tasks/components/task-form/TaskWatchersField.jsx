import { Avatar, Button } from '../../../../components/ui'
import { getMemberDisplayName } from '../../utils/checklist'

export default function TaskWatchersField({
  onAddWatcher,
  onAddWatcherByQuery,
  onRemoveWatcher,
  onWatcherQueryChange,
  selectedWatcherIds,
  watcherMemberById,
  watcherQuery,
  watcherSuggestions,
}) {
  return (
    <div className="rounded-xl border border-slate-200 px-3 py-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <label htmlFor="task-watchers" className="block text-sm font-semibold text-slate-700">
          Observadores
        </label>
        <span className="text-xs text-slate-500">Pesquise por nome ou e-mail</span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="task-watchers"
          className="input"
          placeholder="Ex.: Acme Admin"
          value={watcherQuery}
          onChange={(event) => onWatcherQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              onAddWatcherByQuery()
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={onAddWatcherByQuery}
          disabled={!watcherQuery.trim() && watcherSuggestions.length === 0}
        >
          Adicionar
        </Button>
      </div>

      {watcherSuggestions.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {watcherSuggestions.map((member) => (
            <button
              key={member.user_id}
              type="button"
              onClick={() => onAddWatcher(member)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
            >
              <Avatar name={getMemberDisplayName(member)} src={member.avatar_url} size="sm" />
              {getMemberDisplayName(member)}
            </button>
          ))}
        </div>
      ) : null}

      {selectedWatcherIds.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {selectedWatcherIds.map((userId) => {
            const member = watcherMemberById.get(userId)
            return (
              <button
                key={userId}
                type="button"
                onClick={() => onRemoveWatcher(userId)}
                className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-900 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
              >
                {member ? <Avatar name={getMemberDisplayName(member)} src={member.avatar_url} size="sm" /> : null}
                {member ? getMemberDisplayName(member) : `Usuário #${userId}`} ×
              </button>
            )
          })}
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-500">Nenhum observador selecionado.</p>
      )}
    </div>
  )
}