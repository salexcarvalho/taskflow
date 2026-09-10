import { DEFAULT_PRIMARY_COLOR } from '../../../lib/branding'

export const projectFormDefaultValues = {
  title: '',
  description: '',
  priority: 'medium',
  start_date: '',
  end_date: '',
  status: 'draft',
  tags: '',
  budget: '',
  client_name: '',
  color: DEFAULT_PRIMARY_COLOR,
  icon: '',
}

export function buildProjectFormValues(project) {
  return {
    title: project.title || '',
    description: project.description || '',
    priority: project.priority || 'medium',
    start_date: project.start_date || '',
    end_date: project.end_date || '',
    status: project.status || 'draft',
    tags: Array.isArray(project.tags) ? project.tags.join(', ') : '',
    budget: project.budget ?? '',
    client_name: project.client_name || '',
    color: project.color || DEFAULT_PRIMARY_COLOR,
    icon: project.icon || '',
  }
}

export function buildProjectPayload(data) {
  return {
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
  }
}