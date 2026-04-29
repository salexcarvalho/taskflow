import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as clientsApi from '../api/clients'
import { useAuth } from '../context/AuthContext'
import { Button, Card } from '../components/ui'

const EMPTY_FORM = {
  name: '',
  company_name: '',
  email: '',
  phone: '',
  document: '',
  notes: '',
}

export default function ClientsPage() {
  const [search, setSearch] = useState('')
  const [editingClient, setEditingClient] = useState(null)
  const [msg, setMsg] = useState('')
  const { activeWorkspaceId } = useAuth()
  const queryClient = useQueryClient()
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ defaultValues: EMPTY_FORM })

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ['clients', activeWorkspaceId],
    queryFn: () => clientsApi.getClients(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const filteredClients = useMemo(() => {
    if (!search) return clients
    const normalized = search.toLowerCase()
    return clients.filter((client) => {
      const haystack = [client.name, client.company_name, client.email, client.document]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(normalized)
    })
  }, [clients, search])

  const createMutation = useMutation({
    mutationFn: (payload) => clientsApi.createClient(activeWorkspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', activeWorkspaceId] })
      reset(EMPTY_FORM)
      setMsg('Cliente cadastrado com sucesso.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ clientId, payload }) => clientsApi.updateClient(clientId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', activeWorkspaceId] })
      reset(EMPTY_FORM)
      setEditingClient(null)
      setMsg('Cliente atualizado com sucesso.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (clientId) => clientsApi.deleteClient(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients', activeWorkspaceId] })
      if (editingClient) {
        setEditingClient(null)
        reset(EMPTY_FORM)
      }
      setMsg('Cliente arquivado.')
      setTimeout(() => setMsg(''), 3000)
    },
  })

  const onSubmit = (data) => {
    const payload = {
      name: data.name,
      company_name: data.company_name || null,
      email: data.email || null,
      phone: data.phone || null,
      document: data.document || null,
      notes: data.notes || null,
    }

    if (editingClient) {
      updateMutation.mutate({ clientId: editingClient.id, payload })
      return
    }

    createMutation.mutate(payload)
  }

  const handleEdit = (client) => {
    setEditingClient(client)
    reset({
      name: client.name || '',
      company_name: client.company_name || '',
      email: client.email || '',
      phone: client.phone || '',
      document: client.document || '',
      notes: client.notes || '',
    })
  }

  const handleCancelEdit = () => {
    setEditingClient(null)
    reset(EMPTY_FORM)
  }

  const stats = [
    { label: 'Clientes ativos', value: clients.length },
    { label: 'Com e-mail', value: clients.filter((client) => client.email).length },
    { label: 'Com documento', value: clients.filter((client) => client.document).length },
  ]

  let clientRows = filteredClients.map((client) => (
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
          <Button type="button" variant="ghost" size="sm" onClick={() => handleEdit(client)}>Editar</Button>
          <Button type="button" variant="danger" size="sm" onClick={() => archiveMutation.mutate(client.id)}>Arquivar</Button>
        </div>
      </td>
    </tr>
  ))

  if (isLoading) {
    clientRows = [
      <tr key="loading">
        <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-400">
          <div className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[color:var(--color-primary-dark)]" />
        </td>
      </tr>,
    ]
  } else if (filteredClients.length === 0) {
    clientRows = [
      <tr key="empty">
        <td colSpan={4} className="px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-500">Nenhum cliente encontrado</p>
          <p className="mt-0.5 text-xs text-slate-400">Cadastre o primeiro cliente no painel ao lado.</p>
        </td>
      </tr>,
    ]
  }

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Cadastro de Clientes</h1>
          <p className="mt-1 text-slate-500">Centralize clientes do workspace e reutilize esse cadastro em projetos e planos.</p>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-1 text-3xl font-heading font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">{msg}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr_380px]">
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
              onChange={(event) => setSearch(event.target.value)}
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
              <tbody className="divide-y divide-[color:var(--border)]">{clientRows}</tbody>
            </table>
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h2 className="text-lg font-heading font-semibold text-slate-900">
              {editingClient ? 'Editar cliente' : 'Novo cliente'}
            </h2>
            <p className="text-sm text-slate-500">
              {editingClient ? 'Atualize os dados do cliente selecionado.' : 'Cadastre dados essenciais para reutilizar em projetos e relatórios.'}
            </p>
          </div>

          <form className="space-y-3" onSubmit={handleSubmit(onSubmit)}>
            <div>
              <label htmlFor="client-name" className="mb-1.5 block text-sm font-semibold text-slate-700">Nome</label>
              <input id="client-name" className="input" {...register('name', { required: 'Nome é obrigatório' })} />
              {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
            </div>
            <div>
              <label htmlFor="client-company" className="mb-1.5 block text-sm font-semibold text-slate-700">Empresa</label>
              <input id="client-company" className="input" {...register('company_name')} />
            </div>
            <div>
              <label htmlFor="client-email" className="mb-1.5 block text-sm font-semibold text-slate-700">E-mail</label>
              <input id="client-email" type="email" className="input" {...register('email')} />
            </div>
            <div>
              <label htmlFor="client-phone" className="mb-1.5 block text-sm font-semibold text-slate-700">Telefone</label>
              <input id="client-phone" className="input" {...register('phone')} />
            </div>
            <div>
              <label htmlFor="client-document" className="mb-1.5 block text-sm font-semibold text-slate-700">CPF/CNPJ</label>
              <input id="client-document" className="input" {...register('document')} />
            </div>
            <div>
              <label htmlFor="client-notes" className="mb-1.5 block text-sm font-semibold text-slate-700">Notas</label>
              <textarea id="client-notes" className="input min-h-[120px] resize-y" {...register('notes')} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {editingClient ? <Button type="button" variant="ghost" onClick={handleCancelEdit}>Cancelar</Button> : null}
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingClient ? 'Salvar cliente' : 'Cadastrar cliente'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
