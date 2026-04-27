import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import AiFieldAssistButton from '../components/ai/AiFieldAssistButton'
import * as clientsApi from '../api/clients'
import * as projectsApi from '../api/projects'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { Button, Card, Badge } from '../components/ui'

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const statusTone = {
  draft: 'bg-slate-100 text-slate-600',
  planned: 'bg-indigo-100 text-indigo-700',
  active: 'bg-sky-100 text-sky-700',
  on_hold: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-slate-200 text-slate-500',
}

const priorityTone = {
  low: 'bg-emerald-100 text-emerald-700',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-orange-100 text-orange-700',
  critical: 'bg-rose-100 text-rose-700',
}

const statusLabel = {
  draft: 'Rascunho',
  planned: 'Planejado',
  active: 'Ativo',
  on_hold: 'Em espera',
  completed: 'Concluído',
  archived: 'Arquivado',
}

export default function ProjectsPage() {
  const [showModal, setShowModal] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [aiFeedback, setAiFeedback] = useState('')
  const queryClient = useQueryClient()
  const { activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      start_date: '',
      end_date: '',
      status: 'draft',
      tags: '',
      budget: '',
      client_name: '',
      color: '#0f766e',
      icon: '',
    },
  })

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', activeWorkspaceId],
    queryFn: () => projectsApi.getProjects(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const { data: clients = [] } = useQuery({
    queryKey: ['clients', activeWorkspaceId, 'project-select'],
    queryFn: () => clientsApi.getClients(activeWorkspaceId),
    enabled: Boolean(activeWorkspaceId),
  })

  const createMutation = useMutation({
    mutationFn: (payload) => projectsApi.createProject(payload, activeWorkspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', activeWorkspaceId] })
      setShowModal(false)
      reset()
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ projectId, payload }) => projectsApi.updateProject(projectId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', activeWorkspaceId] })
      setShowModal(false)
      setEditingProject(null)
      reset()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: projectsApi.deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', activeWorkspaceId] })
    },
  })

  useEffect(() => {
    if (!showModal) {
      return undefined
    }

    const onEscape = (event) => {
      if (event.key === 'Escape') {
        setShowModal(false)
      }
    }

    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [showModal])

  const onSubmit = (data) => {
    if (editingProject) {
      updateMutation.mutate({
        projectId: editingProject.id,
        payload: {
          title: data.title,
          description: data.description || null,
          status: data.status || 'draft',
          priority: data.priority || 'medium',
          start_date: data.start_date || null,
          end_date: data.end_date || null,
          tags: data.tags ? data.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
          budget: data.budget ? Number(data.budget) : null,
          client_name: data.client_name || null,
          color: data.color || null,
          icon: data.icon || null,
        },
      })
      return
    }

    createMutation.mutate({
      title: data.title,
      description: data.description || null,
      status: data.status || 'draft',
      priority: data.priority || 'medium',
      start_date: data.start_date || null,
      end_date: data.end_date || null,
      tags: data.tags ? data.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
      budget: data.budget ? Number(data.budget) : null,
      client_name: data.client_name || null,
      color: data.color || null,
      icon: data.icon || null,
    })
  }

  const openCreateModal = () => {
    setEditingProject(null)
    setAiFeedback('')
    reset({
      title: '',
      description: '',
      priority: 'medium',
      start_date: '',
      end_date: '',
      status: 'draft',
      tags: '',
      budget: '',
      client_name: '',
      color: '#0f766e',
      icon: '',
    })
    setShowModal(true)
  }

  const openEditModal = (project) => {
    setEditingProject(project)
    setAiFeedback('')
    reset({
      title: project.title || '',
      description: project.description || '',
      priority: project.priority || 'medium',
      start_date: project.start_date || '',
      end_date: project.end_date || '',
      status: project.status || 'draft',
      tags: Array.isArray(project.tags) ? project.tags.join(', ') : '',
      budget: project.budget ?? '',
      client_name: project.client_name || '',
      color: project.color || '#0f766e',
      icon: project.icon || '',
    })
    setShowModal(true)
  }

  const onDeletePlan = (planId, planTitle) => {
    const confirmed = window.confirm(`Excluir o projeto "${planTitle}"?`)
    if (confirmed) {
      deleteMutation.mutate(planId)
    }
  }

  const selectedClientName = editingProject?.client_name || ''
  const clientOptions = clients.slice().sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
  const hasLegacyClient = selectedClientName && !clientOptions.some((client) => client.name === selectedClientName)

  return (
    <div className="space-y-6">
      <Card soft className="page-hero flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Visão geral</p>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Meus Projetos</h1>
          <p className="text-slate-600">
            <span className="tabular-nums font-semibold">{projects.length}</span> projetos registrados.
          </p>
        </div>

        <Button type="button" onClick={openCreateModal}>
          + Novo projeto
        </Button>
      </Card>

      {isLoading ? (
        <Card>
          <p className="text-sm text-slate-500">Carregando projetos...</p>
        </Card>
      ) : projects.length === 0 ? (
        <Card className="text-center">
          <p className="text-slate-600">Nenhum projeto criado.</p>
          <p className="mt-1 text-sm text-slate-500">Comece adicionando seus primeiros projetos.</p>
        </Card>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Projetos cadastrados">
          {projects.map((project) => {
            const progressBase = project.progress_percentage ?? project.progress ?? 0
            const progress = Math.min(100, Math.max(0, Math.round(progressBase)))
            return (
              <Card key={project.id} className="interactive-lift flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-heading font-semibold text-slate-900">
                      {project.icon ? `${project.icon} ` : ''}{project.title}
                    </h2>
                    {project.description ? (
                      <p className="mt-1 line-clamp-3 text-sm text-slate-600">{project.description}</p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">Sem descrição.</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      toggleFavorite({
                        id: project.id,
                        type: 'plan',
                        label: project.title,
                        path: '/projects',
                      })
                    }
                    className="text-slate-300 hover:text-amber-500"
                    aria-label="Favoritar projeto"
                  >
                    {isFavorite('plan', project.id) ? '★' : '☆'}
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge className={statusTone[project.status] || statusTone.draft}>{statusLabel[project.status] || project.status}</Badge>
                    <Badge className={priorityTone[project.priority] || priorityTone.medium}>{project.priority || 'medium'}</Badge>
                  </div>
                  <span className="tabular-nums text-sm font-semibold text-slate-700">{progress}%</span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${progress}%`, backgroundColor: project.color || '#0f766e' }}
                    aria-hidden="true"
                  />
                </div>

                {project.start_date && project.end_date ? (
                  <p className="mt-3 text-sm text-slate-600">
                    {dateFormatter.format(new Date(project.start_date))} - {dateFormatter.format(new Date(project.end_date))}
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-slate-400">Período não definido.</p>
                )}

                <div className="mt-2 space-y-1 text-xs text-slate-600">
                  {project.client_name ? <p>Cliente: <span className="font-semibold">{project.client_name}</span></p> : null}
                  {project.budget ? <p>Budget: <span className="font-semibold">R$ {Number(project.budget).toFixed(2)}</span></p> : null}
                  {Array.isArray(project.tags) && project.tags.length ? <p>Tags: {project.tags.join(', ')}</p> : null}
                </div>

                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    onClick={() => openEditModal(project)}
                    variant="secondary"
                    className="mr-2"
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    onClick={() => onDeletePlan(project.id, project.title)}
                    disabled={deleteMutation.isPending}
                    variant="ghost"
                    className="border border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    Excluir
                  </Button>
                </div>
              </Card>
            )
          })}
        </section>
      )}

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md" onClick={() => setShowModal(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
            className="dialog-panel max-h-[92vh] w-full max-w-2xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/96 px-6 py-4 backdrop-blur">
              <h2 id="project-modal-title" className="text-2xl font-heading font-semibold text-slate-900">
                {editingProject ? 'Editar projeto' : 'Novo projeto'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Fechar modal de novo projeto"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--border)] text-lg text-slate-500 transition hover:bg-[color:var(--bg-soft)] hover:text-slate-800"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5 px-6 py-5" autoComplete="off">
              {createMutation.error || updateMutation.error ? (
                <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Não foi possível salvar o projeto. Tente novamente.
                </div>
              ) : null}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor="project-title" className="block text-sm font-semibold text-slate-700">
                    Título
                  </label>
                  <AiFieldAssistButton
                    workspaceId={activeWorkspaceId}
                    resourceType="project"
                    targetField="title"
                    getValues={getValues}
                    setValue={setValue}
                    onFeedback={setAiFeedback}
                  />
                </div>
                <input
                  id="project-title"
                  className="input"
                  placeholder="Ex.: Projeto Q3"
                  {...register('title', { required: 'Título é obrigatório.' })}
                />
                {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label htmlFor="project-description" className="block text-sm font-semibold text-slate-700">
                    Descrição
                  </label>
                  <AiFieldAssistButton
                    workspaceId={activeWorkspaceId}
                    resourceType="project"
                    targetField="description"
                    getValues={getValues}
                    setValue={setValue}
                    onFeedback={setAiFeedback}
                  />
                </div>
                <textarea
                  id="project-description"
                  rows={3}
                  className="input"
                  placeholder="Escopo e metas principais"
                  {...register('description')}
                />
              </div>

              {aiFeedback ? (
                <div className={`rounded-lg border px-3 py-2 text-sm ${aiFeedback.includes('Não foi') || aiFeedback.includes('Selecione') || aiFeedback.includes('Preencha') ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-teal-200 bg-teal-50 text-teal-800'}`}>
                  {aiFeedback}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="project-status" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Status
                  </label>
                  <select id="project-status" className="input" {...register('status')}>
                    <option value="draft">Rascunho</option>
                    <option value="planned">Planejado</option>
                    <option value="active">Ativo</option>
                    <option value="on_hold">Em espera</option>
                    <option value="completed">Concluído</option>
                    <option value="archived">Arquivado</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="project-priority" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Prioridade
                  </label>
                  <select id="project-priority" className="input" {...register('priority')}>
                    <option value="low">Baixa</option>
                    <option value="medium">Média</option>
                    <option value="high">Alta</option>
                    <option value="critical">Crítica</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="project-start-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Início
                  </label>
                  <input id="project-start-date" type="date" className="input" {...register('start_date')} />
                </div>

                <div>
                  <label htmlFor="project-end-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Fim
                  </label>
                  <input id="project-end-date" type="date" className="input" {...register('end_date')} />
                </div>

                <div>
                  <label htmlFor="project-client" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Cliente
                  </label>
                  <select id="project-client" className="input" {...register('client_name')}>
                    <option value="">Sem cliente</option>
                    {hasLegacyClient ? <option value={selectedClientName}>{selectedClientName}</option> : null}
                    {clientOptions.map((client) => (
                      <option key={client.id} value={client.name}>{client.name}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    Use um cliente cadastrado na área de Clientes para manter o projeto vinculado ao cadastro oficial.
                  </p>
                </div>

                <div>
                  <label htmlFor="project-budget" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Budget (R$)
                  </label>
                  <input id="project-budget" type="number" min="0" step="0.01" className="input" {...register('budget')} />
                </div>

                <div>
                  <label htmlFor="project-color" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Cor
                  </label>
                  <input id="project-color" type="color" className="h-11 w-full rounded-lg border border-slate-300 bg-white" {...register('color')} />
                </div>

                <div>
                  <label htmlFor="project-icon" className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Ícone (emoji)
                  </label>
                  <input id="project-icon" className="input" placeholder="🚀" {...register('icon')} />
                </div>
              </div>

              <div>
                <label htmlFor="project-tags" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Tags (separadas por vírgula)
                </label>
                <input id="project-tags" className="input" placeholder="saas, q2, estratégico" {...register('tags')} />
              </div>

              <div className="mt-2 flex flex-col-reverse gap-2 border-t border-[color:var(--border)] pt-4 sm:flex-row sm:justify-end">
                <Button type="button" onClick={() => setShowModal(false)} variant="secondary">
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {createMutation.isPending || updateMutation.isPending
                    ? 'Salvando...'
                    : (editingProject ? 'Salvar alterações' : 'Criar projeto')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
