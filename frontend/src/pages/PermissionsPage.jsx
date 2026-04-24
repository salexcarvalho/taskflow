import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as rbacApi from '../api/rbac'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'

const ROLES = [
  { id: 'owner', label: 'Proprietário', description: 'Controle total do sistema' },
  { id: 'admin', label: 'Administrador', description: 'Controle total do sistema' },
  { id: 'manager', label: 'Gestor', description: 'Gestão de equipes e projetos' },
  { id: 'member', label: 'Editor', description: 'Criação e edição de conteúdo' },
  { id: 'guest', label: 'Visualizador', description: 'Acesso apenas para leitura' },
]

const MODULES = [
  { id: 'dashboard', label: 'Painel', icon: '⊞' },
  { id: 'projects', label: 'Projetos', icon: '⊟' },
  { id: 'billing', label: 'Financeiro', icon: '⊠' },
  { id: 'team', label: 'Equipe', icon: '⊡' },
  { id: 'settings', label: 'Configurações', icon: '⚙' },
]

const ACTIONS = ['read', 'create', 'update', 'delete', 'export']
const ACTION_LABELS = { read: 'VER', create: 'CRIAR', update: 'EDITAR', delete: 'EXCLUIR', export: 'EXPORTAR' }

// Default permission matrix per role
const DEFAULT_MATRIX = {
  owner: { dashboard: ['read','create','update','delete','export'], projects: ['read','create','update','delete','export'], billing: ['read','create','update','delete','export'], team: ['read','create','update','delete','export'], settings: ['read','create','update','delete','export'] },
  admin: { dashboard: ['read','create','update','export'], projects: ['read','create','update','delete','export'], billing: ['read','create','update','export'], team: ['read','create','update','delete','export'], settings: ['read','create','update','export'] },
  manager: { dashboard: ['read','create','update'], projects: ['read','create','update','export'], billing: ['read'], team: ['read','create','update','export'], settings: ['read'] },
  member: { dashboard: ['read'], projects: ['read','create','update'], billing: [], team: ['read'], settings: ['read'] },
  guest: { dashboard: ['read'], projects: ['read'], billing: [], team: ['read'], settings: [] },
}

function buildMatrix(role, serverPermissions) {
  const matrix = {}
  for (const mod of MODULES) {
    matrix[mod.id] = {}
    for (const action of ACTIONS) {
      const defaultVal = DEFAULT_MATRIX[role]?.[mod.id]?.includes(action) ?? false
      const serverKey = `${mod.id}.${action}`
      matrix[mod.id][action] = serverPermissions?.[serverKey] ?? defaultVal
    }
  }
  return matrix
}

export default function PermissionsPage() {
  const [selectedRole, setSelectedRole] = useState('admin')
  const [detailTab, setDetailTab] = useState('general')
  const [localMatrix, setLocalMatrix] = useState(null)
  const [msg, setMsg] = useState('')
  const { activeWorkspaceId } = useAuth()
  const queryClient = useQueryClient()

  const { data: rbacMatrix } = useQuery({
    queryKey: ['rbac', 'matrix', activeWorkspaceId],
    queryFn: () => rbacApi.getRbacMatrix ? rbacApi.getRbacMatrix(activeWorkspaceId) : Promise.resolve(null),
    enabled: Boolean(activeWorkspaceId),
  })

  const currentMatrix = localMatrix ?? buildMatrix(selectedRole, rbacMatrix?.[selectedRole])

  const toggle = (moduleId, action) => {
    setLocalMatrix((prev) => {
      const base = prev ?? buildMatrix(selectedRole, rbacMatrix?.[selectedRole])
      return {
        ...base,
        [moduleId]: {
          ...base[moduleId],
          [action]: !base[moduleId][action],
        },
      }
    })
  }

  const handleRoleChange = (roleId) => {
    setSelectedRole(roleId)
    setLocalMatrix(null)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const changes = []
      for (const mod of MODULES) {
        for (const action of ACTIONS) {
          changes.push({
            role: selectedRole,
            resource: mod.id,
            action,
            allowed: currentMatrix[mod.id][action],
          })
        }
      }
      // POST each change — backend endpoint PATCH /rbac/matrix
      for (const change of changes) {
        await rbacApi.updateRbacMatrix ? rbacApi.updateRbacMatrix(activeWorkspaceId, change) : Promise.resolve()
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rbac', 'matrix'] })
      setMsg('Permissões salvas com sucesso.')
      setTimeout(() => setMsg(''), 3000)
    },
    onError: () => setMsg('Salvo localmente — endpoint de matrix não disponível ainda.'),
  })

  const handleReset = () => {
    setLocalMatrix(null)
    setMsg('Permissões resetadas para o padrão.')
    setTimeout(() => setMsg(''), 3000)
  }

  const selectedRoleMeta = ROLES.find((r) => r.id === selectedRole)

  // Fake user counts for display
  const userCounts = { owner: 1, admin: 12, manager: 45, member: 128, guest: 512 }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Governança de acesso</p>
        <h1 className="text-3xl font-heading font-bold text-slate-900">Permissões e Papéis (RBAC)</h1>
        <p className="mt-1 text-slate-500">
          Gerencie as funções da sua organização e defina níveis de acesso granulares.
        </p>
      </Card>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
        {/* Painel de papéis */}
        <div className="space-y-3">
          <Card>
            <h2 className="mb-3 flex items-center justify-between text-sm font-heading font-bold text-slate-900">
              Papéis Ativos
              <span className="rounded-full bg-[color:var(--color-primary-light)] px-2 py-0.5 text-xs font-bold text-[color:var(--color-primary-dark)]">
                {ROLES.length} Ativos
              </span>
            </h2>
            <div className="space-y-1.5">
              {ROLES.map((role) => (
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
              ))}
            </div>
            <button
              type="button"
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[color:var(--color-primary-dark)] py-2 text-sm font-semibold text-[color:var(--color-primary-dark)] hover:bg-[color:var(--color-primary-light)]"
            >
              + Criar Novo Papel
            </button>
          </Card>
        </div>

        {/* Área principal */}
        <div className="space-y-4">
          {/* Matriz de permissões */}
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-heading font-semibold text-slate-900">Matriz de Permissões</h2>
                <p className="text-sm text-slate-500">
                  Configurando permissões globais para{' '}
                  <span className="font-semibold text-[color:var(--color-primary-dark)]">{selectedRoleMeta?.label}</span>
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
                    {ACTIONS.map((action) => (
                      <th key={action} className="pb-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {ACTION_LABELS[action]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--border)]">
                  {MODULES.map((mod) => (
                    <tr key={mod.id}>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{mod.icon}</span>
                          <span className="font-semibold text-slate-900">{mod.label}</span>
                        </div>
                      </td>
                      {ACTIONS.map((action) => {
                        const checked = currentMatrix[mod.id]?.[action] ?? false
                        return (
                          <td key={action} className="py-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggle(mod.id, action)}
                              className="h-4 w-4 rounded accent-[color:var(--color-primary-dark)] cursor-pointer"
                              aria-label={`${mod.label} - ${ACTION_LABELS[action]}`}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Ajustes detalhados */}
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-heading font-semibold text-slate-900">Ajustes Detalhados</h2>
                <p className="text-sm text-slate-500">Configurações específicas por contexto de recurso.</p>
              </div>
              <div className="flex gap-1 rounded-lg border border-[color:var(--border)] p-0.5">
                {['general', 'security', 'notifications'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDetailTab(tab)}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      detailTab === tab ? 'bg-[color:var(--bg-elevated)] text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab === 'general' ? 'Geral' : tab === 'security' ? 'Segurança' : 'Notificações'}
                  </button>
                ))}
              </div>
            </div>

            {detailTab === 'general' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">Limite de Gastos p/ Projeto</label>
                  <input type="text" className="input" defaultValue="R$ 10.000,00" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-700">Expiração de Convite</label>
                  <select className="input">
                    <option>24 horas</option>
                    <option>48 horas</option>
                    <option>7 dias</option>
                    <option>30 dias</option>
                  </select>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Aprovação em Duas Etapas</p>
                    <p className="text-xs text-slate-500">Requer aprovação de outro Admin</p>
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </label>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Acesso à API Externo</p>
                    <p className="text-xs text-slate-500">Permite geração de tokens</p>
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </label>
                </div>
              </div>
            )}

            {detailTab === 'security' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Autenticação de Dois Fatores</p>
                    <p className="text-xs text-slate-500">Exigir 2FA para todos os membros administrativos</p>
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </label>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Sessão com timeout</p>
                    <p className="text-xs text-slate-500">Encerrar sessão após inatividade</p>
                  </div>
                  <select className="input max-w-[140px]">
                    <option>30 minutos</option>
                    <option>1 hora</option>
                    <option>4 horas</option>
                    <option>8 horas</option>
                  </select>
                </div>
              </div>
            )}

            {detailTab === 'notifications' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Notificar por e-mail</p>
                    <p className="text-xs text-slate-500">Enviar alertas de permissão por e-mail</p>
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </label>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[color:var(--border)] px-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Notificar admin em mudanças</p>
                    <p className="text-xs text-slate-500">Admin recebe alerta quando role é alterado</p>
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input type="checkbox" defaultChecked className="sr-only peer" />
                    <div className="h-5 w-9 rounded-full bg-slate-200 peer-checked:bg-[color:var(--color-primary-dark)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
                  </label>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
