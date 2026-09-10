import { Button, Card } from '../../../components/ui'

function ClientTableRows({ clients, isLoading, onArchive, onEdit }) {
  if (isLoading) {
    return (
      <tr>
        <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">
          <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[color:var(--color-primary-dark)]" />
        </td>
      </tr>
    )
  }

  if (clients.length === 0) {
    return (
      <tr>
        <td colSpan={4} className="px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-500">Nenhum cliente encontrado</p>
          <p className="mt-0.5 text-xs text-slate-400">Cadastre o primeiro cliente no painel ao lado.</p>
        </td>
      </tr>
    )
  }

  return clients.map((client) => (
    <tr key={client.id}>
      <td className="px-4 py-3 align-top">
        <p className="font-semibold text-slate-900">{client.name}</p>
        {client.company_name ? <p className="text-xs text-slate-500">{client.company_name}</p> : null}
      </td>
      <td className="px-4 py-3 align-top text-slate-600">
        {client.email ? <p>{client.email}</p> : <p className="text-slate-300">Sem e-mail</p>}
        {client.phone ? <p className="text-xs text-slate-500">{client.phone}</p> : null}
      </td>
      <td className="px-4 py-3 align-top text-slate-600">{client.document || <span className="text-slate-300">Sem documento</span>}</td>
      <td className="px-4 py-3 text-right">
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(client)}>Editar</Button>
          <Button type="button" variant="danger" size="sm" onClick={() => onArchive(client.id)}>Arquivar</Button>
        </div>
      </td>
    </tr>
  ))
}

export default function ClientsTable({ clients, isLoading, onArchive, onEdit, onSearchChange, search }) {
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-heading font-semibold text-slate-900">Base de clientes</h2>
          <p className="text-sm text-slate-500">Pesquise e acompanhe os clientes já vinculados ao workspace.</p>
        </div>
        <input
          type="search"
          className="input max-w-xs"
          placeholder="Buscar cliente..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[color:var(--border)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[color:var(--border)] bg-[color:var(--bg-elevated)]">
              <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Cliente</th>
              <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Contato</th>
              <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">Documento</th>
              <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-slate-400">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[color:var(--border)]">
            <ClientTableRows clients={clients} isLoading={isLoading} onArchive={onArchive} onEdit={onEdit} />
          </tbody>
        </table>
      </div>
    </Card>
  )
}