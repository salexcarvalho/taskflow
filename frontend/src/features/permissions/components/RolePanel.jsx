import { Button, Card } from '../../../components/ui'
import { getRoleMeta } from '../constants/permissionsConfig'

export default function RolePanel({
  availableRoles,
  createRoleMutation,
  handleRoleChange,
  newRoleName,
  roleLabels,
  selectedRole,
  setNewRoleName,
  setShowCreateRoleForm,
  showCreateRoleForm,
  userCounts,
}) {
  return (
    <Card>
      <h2 className="mb-3 flex items-center justify-between text-sm font-heading font-bold text-slate-900">
        <span>Papéis Ativos</span>
        <span className="rounded-full bg-[color:var(--color-primary-light)] px-2 py-0.5 text-xs font-bold text-[color:var(--color-primary-dark)]">
          {availableRoles.length} Ativos
        </span>
      </h2>
      <div className="space-y-1.5">
        {availableRoles.map((roleId) => {
          const role = getRoleMeta(roleId, roleLabels)
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => handleRoleChange(role.id)}
              className={`interactive-lift w-full rounded-xl border p-3 text-left transition-colors ${
                selectedRole === role.id
                  ? 'border-[color:var(--color-primary-dark)] bg-[color:var(--color-primary-light)]'
                  : 'border-[color:var(--border)] hover:bg-[color:var(--bg-soft)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <p className={`text-sm font-semibold ${selectedRole === role.id ? 'text-[color:var(--color-primary-dark)]' : 'text-slate-900'}`}>
                  {role.label}
                </p>
                <span className="text-xs font-semibold text-[color:var(--color-primary-dark)]">
                  {userCounts[role.id] || 0} usuários &rsaquo;
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{role.description}</p>
            </button>
          )
        })}
      </div>
      {showCreateRoleForm ? (
        <div className="mt-3 space-y-2 rounded-xl border border-dashed border-[color:var(--color-primary-dark)] p-3">
          <input
            className="input"
            placeholder="Ex.: Observador Plus"
            value={newRoleName}
            onChange={(event) => setNewRoleName(event.target.value)}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => createRoleMutation.mutate({ name: newRoleName })}
              disabled={createRoleMutation.isPending || newRoleName.trim().length < 3}
            >
              {createRoleMutation.isPending ? 'Criando...' : 'Criar papel'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowCreateRoleForm(false)
                setNewRoleName('')
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowCreateRoleForm(true)}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[color:var(--color-primary-dark)] py-2 text-sm font-semibold text-[color:var(--color-primary-dark)] hover:bg-[color:var(--color-primary-light)]"
        >
          + Criar Novo Papel
        </button>
      )}
    </Card>
  )
}