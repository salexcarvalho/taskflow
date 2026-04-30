import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as clientsApi from '../api/clients'
import { useAuth } from '../context/AuthContext'
import { Card } from '../components/ui'
import ClientFormCard from '../features/clients/components/ClientFormCard'
import ClientsTable from '../features/clients/components/ClientsTable'
import { formatCpfOrCnpj } from '../utils/brFields'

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
      document: formatCpfOrCnpj(client.document || ''),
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
        <ClientsTable
          clients={filteredClients}
          isLoading={isLoading}
          onArchive={(clientId) => archiveMutation.mutate(clientId)}
          onEdit={handleEdit}
          onSearchChange={setSearch}
          search={search}
        />

        <ClientFormCard
          editingClient={editingClient}
          errors={errors}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          onCancelEdit={handleCancelEdit}
          onSubmit={handleSubmit(onSubmit)}
          register={register}
        />
      </div>
    </div>
  )
}
