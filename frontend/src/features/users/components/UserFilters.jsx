import { FILTERABLE_ROLES, ROLE_LABELS } from '../constants/usersDisplay'

export default function UserFilters({ roleFilter, search, setRoleFilter, setSearch }) {
  return (
    <div className="field-toolbar">
      <div className="field-grow relative">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
        </svg>
        <input
          type="search"
          className="input h-10 pl-9 text-sm"
          placeholder="Buscar por nome, e-mail, CPF, telefone ou cidade..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <select
        className="input select-compact h-10 text-sm"
        value={roleFilter}
        onChange={(event) => setRoleFilter(event.target.value)}
      >
        <option value="">Todos os papéis</option>
        {FILTERABLE_ROLES.map((role) => (
          <option key={role} value={role}>{ROLE_LABELS[role] || role}</option>
        ))}
      </select>
      {(search || roleFilter) ? (
        <button type="button" onClick={() => { setSearch(''); setRoleFilter('') }} className="btn btn-ghost btn-sm">Limpar</button>
      ) : null}
    </div>
  )
}