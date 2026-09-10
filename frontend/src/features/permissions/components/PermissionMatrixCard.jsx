import { Button, Card } from '../../../components/ui'
import { ACTION_LABELS, RESOURCE_META } from '../constants/permissionsConfig'
import ResourceIcon from './ResourceIcon'

export default function PermissionMatrixCard({
  actionColumns,
  canRenameSelectedRole,
  editingRoleName,
  handleReset,
  renameRoleMutation,
  resourceEntries,
  saveMutation,
  selectedRole,
  selectedRoleMeta,
  setEditingRoleName,
  toggle,
}) {
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">Matriz de Permissões</h2>
          <p className="text-sm text-slate-500">
            Configurando permissões globais para{' '}
            <span className="font-semibold text-[color:var(--color-primary-dark)]">{selectedRoleMeta?.label}</span>
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:max-w-lg sm:flex-row sm:items-center">
            <input
              className="input"
              value={editingRoleName}
              disabled={!canRenameSelectedRole}
              onChange={(event) => setEditingRoleName(event.target.value)}
              placeholder="Nome do papel"
            />
            {canRenameSelectedRole ? (
              <Button
                size="sm"
                onClick={() => renameRoleMutation.mutate({ roleId: selectedRole, name: editingRoleName })}
                disabled={renameRoleMutation.isPending || editingRoleName.trim().length < 3}
              >
                {renameRoleMutation.isPending ? 'Salvando nome...' : 'Salvar nome'}
              </Button>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {canRenameSelectedRole ? 'Papéis customizados podem ser renomeados aqui.' : 'Papéis padrão usam nomenclatura fixa.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={handleReset}>Resetar</Button>
          <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Salvando...' : 'Salvar Alterações'}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[color:var(--border)]">
              <th className="pb-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Módulo</th>
              {actionColumns.map((action) => (
                <th key={action} className="pb-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {ACTION_LABELS[action] || action.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--border)]">
            {resourceEntries.map(([resourceId, actions]) => (
              <tr key={resourceId}>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[color:var(--bg-elevated)] text-[color:var(--text-secondary)]">
                      <ResourceIcon />
                    </span>
                    <span className="font-semibold text-slate-900">{RESOURCE_META[resourceId]?.label || resourceId}</span>
                  </div>
                </td>
                {actionColumns.map((action) => {
                  const checked = (actions[action] || []).includes(selectedRole)
                  return (
                    <td key={action} className="py-3 text-center">
                      {action in actions ? (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(resourceId, action)}
                          className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)] cursor-pointer"
                          aria-label={`${RESOURCE_META[resourceId]?.label || resourceId} - ${ACTION_LABELS[action] || action}`}
                        />
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}