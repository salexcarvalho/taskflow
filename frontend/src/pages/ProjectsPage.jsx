import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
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
  active: 'bg-sky-100 text-sky-700',
  completed: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-slate-200 text-slate-500',
}

const statusLabel = {
  draft: 'Rascunho',
  active: 'Ativo',
  completed: 'Concluído',
  archived: 'Arquivado',
}

export default function ProjectsPage() {
  const [showModal, setShowModal] = useState(false)
  const queryClient = useQueryClient()
  const { activeWorkspaceId } = useAuth()
  const { toggleFavorite, isFavorite } = useUI()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      description: '',
      start_date: '',
      end_date: '',
    },
  })

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', activeWorkspaceId],
    queryFn: () => projectsApi.getProjects(activeWorkspaceId),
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
    createMutation.mutate({
      ...data,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
    })
  }

  const onDeletePlan = (planId, planTitle) => {
    const confirmed = window.confirm(`Excluir o projeto "${planTitle}"?`)
    if (confirmed) {
      deleteMutation.mutate(planId)
    }
  }

  return (
    <div className="space-y-6">
      <Card soft className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Visão geral</p>
          <h1 className="text-3xl font-heading font-bold text-slate-900">Meus Projetos</h1>
          <p className="text-slate-600">
            <span className="tabular-nums font-semibold">{projects.length}</span> projetos registrados.
          </p>
        </div>

        <Button type="button" onClick={() => setShowModal(true)}>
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
            const progress = Math.min(100, Math.max(0, Math.round(project.progress || 0)))
            return (
              <Card key={project.id} className="interactive-lift flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-heading font-semibold text-slate-900">{project.title}</h2>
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
                  <Badge className={statusTone[project.status] || statusTone.draft}>{statusLabel[project.status] || project.status}</Badge>
                  <span className="tabular-nums text-sm font-semibold text-slate-700">{progress}%</span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-teal-700" style={{ width: `${progress}%` }} aria-hidden="true" />
                </div>

                {project.start_date && project.end_date ? (
                  <p className="mt-3 text-sm text-slate-600">
                    {dateFormatter.format(new Date(project.start_date))} - {dateFormatter.format(new Date(project.end_date))}
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-slate-400">Período não definido.</p>
                )}

                <div className="mt-4 flex justify-end">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
            className="card max-h-[90vh] w-full max-w-xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="project-modal-title" className="text-xl font-heading font-semibold text-slate-900">
                Novo projeto
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Fechar modal de novo projeto"
                className="btn btn-ghost px-2 py-1"
              >
                x
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
              {createMutation.error ? (
                <div role="alert" aria-live="polite" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  Não foi possível criar o projeto. Tente novamente.
                </div>
              ) : null}

              <div>
                <label htmlFor="project-title" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Título
                </label>
                <input
                  id="project-title"
                  className="input"
                  placeholder="Ex.: Projeto Q3"
                  {...register('title', { required: 'Título é obrigatório.' })}
                />
                {errors.title ? <p className="mt-1 text-sm text-rose-600">{errors.title.message}</p> : null}
              </div>

              <div>
                <label htmlFor="project-description" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Descrição
                </label>
                <textarea
                  id="project-description"
                  rows={3}
                  className="input"
                  placeholder="Escopo e metas principais"
                  {...register('description')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button type="button" onClick={() => setShowModal(false)} variant="secondary">
                  Cancelar
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Criando...' : 'Criar projeto'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
