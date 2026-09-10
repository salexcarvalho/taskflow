import { Badge, Button, Card } from '../../../components/ui'
import { DEFAULT_PRIMARY_COLOR } from '../../../lib/branding'
import { dateFormatter, getProjectProgress, priorityTone, statusLabel, statusTone } from '../utils/projectDisplay'

export default function ProjectCard({ deleteMutation, isFavorite, onDeleteProject, onEditProject, project, toggleFavorite }) {
  const progress = getProjectProgress(project)

  return (
    <Card className="interactive-lift flex flex-col">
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
          style={{ width: `${progress}%`, backgroundColor: project.color || DEFAULT_PRIMARY_COLOR }}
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
          onClick={() => onEditProject(project)}
          variant="secondary"
          className="mr-2"
        >
          Editar
        </Button>
        <Button
          type="button"
          onClick={() => onDeleteProject(project.id, project.title)}
          disabled={deleteMutation.isPending}
          variant="ghost"
          className="border border-rose-200 text-rose-700 hover:bg-rose-50"
        >
          Excluir
        </Button>
      </div>
    </Card>
  )
}