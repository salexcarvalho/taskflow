import { Card } from '../../../components/ui'
import ProjectCard from './ProjectCard'

export default function ProjectsListSection({ deleteMutation, isFavorite, isLoading, onDeleteProject, onEditProject, projects, toggleFavorite }) {
  if (isLoading) {
    return (
      <Card>
        <p className="text-sm text-slate-500">Carregando projetos...</p>
      </Card>
    )
  }

  if (projects.length === 0) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">Nenhum projeto criado.</p>
        <p className="mt-1 text-sm text-slate-500">Comece adicionando seus primeiros projetos.</p>
      </Card>
    )
  }

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Projetos cadastrados">
      {projects.map((project) => (
        <ProjectCard
          key={project.id}
          deleteMutation={deleteMutation}
          isFavorite={isFavorite}
          onDeleteProject={onDeleteProject}
          onEditProject={onEditProject}
          project={project}
          toggleFavorite={toggleFavorite}
        />
      ))}
    </section>
  )
}