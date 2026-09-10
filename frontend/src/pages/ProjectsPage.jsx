import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import * as clientsApi from '../api/clients'
import * as projectsApi from '../api/projects'
import { useAuth } from '../context/AuthContext'
import { useUI } from '../context/UIContext'
import { Button, Card } from '../components/ui'
import ProjectFormModal from '../features/projects/components/ProjectFormModal'
import ProjectsListSection from '../features/projects/components/ProjectsListSection'
import { getProjectClientOptions } from '../features/projects/utils/projectDisplay'
import { buildProjectFormValues, buildProjectPayload, projectFormDefaultValues } from '../features/projects/utils/projectForm'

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
  } = useForm({ defaultValues: projectFormDefaultValues })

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
    if (!showModal) return undefined

    const onEscape = (event) => {
      if (event.key === 'Escape') setShowModal(false)
    }

    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [showModal])

  const onSubmit = (data) => {
    const payload = buildProjectPayload(data)
    if (editingProject) {
      updateMutation.mutate({ projectId: editingProject.id, payload })
      return
    }

    createMutation.mutate(payload)
  }

  const openCreateModal = () => {
    setEditingProject(null)
    setAiFeedback('')
    reset(projectFormDefaultValues)
    setShowModal(true)
  }

  const openEditModal = (project) => {
    setEditingProject(project)
    setAiFeedback('')
    reset(buildProjectFormValues(project))
    setShowModal(true)
  }

  const closeModal = () => setShowModal(false)

  const onDeleteProject = (projectId, projectTitle) => {
    const confirmed = window.confirm(`Excluir o projeto "${projectTitle}"?`)
    if (confirmed) {
      deleteMutation.mutate(projectId)
    }
  }

  const selectedClientName = editingProject?.client_name || ''
  const { clientOptions, hasLegacyClient } = getProjectClientOptions(clients, selectedClientName)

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

      <ProjectsListSection
        deleteMutation={deleteMutation}
        isFavorite={isFavorite}
        isLoading={isLoading}
        onDeleteProject={onDeleteProject}
        onEditProject={openEditModal}
        projects={projects}
        toggleFavorite={toggleFavorite}
      />

      {showModal ? (
        <ProjectFormModal
          activeWorkspaceId={activeWorkspaceId}
          aiFeedback={aiFeedback}
          clientOptions={clientOptions}
          createMutation={createMutation}
          editingProject={editingProject}
          errors={errors}
          getValues={getValues}
          handleSubmit={handleSubmit}
          hasLegacyClient={hasLegacyClient}
          onClose={closeModal}
          onSubmit={onSubmit}
          register={register}
          selectedClientName={selectedClientName}
          setAiFeedback={setAiFeedback}
          setValue={setValue}
          updateMutation={updateMutation}
        />
      ) : null}
    </div>
  )
}