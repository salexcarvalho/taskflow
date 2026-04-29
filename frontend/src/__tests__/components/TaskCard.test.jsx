/**
 * Unit tests for TaskCard component.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import TaskCard from '../../components/tasks/TaskCard.jsx'

const baseTask = {
  id: 1,
  title: 'Implementar login',
  status: 'open',
  priority: 'high',
  board_id: 10,
  due_date: null,
  focus_seconds: 0,
  estimated_time_minutes: 30,
  actual_time_minutes: 0,
  is_blocked: false,
}

function renderCard(props = {}) {
  return render(
    <MemoryRouter>
      <TaskCard task={baseTask} {...props} />
    </MemoryRouter>
  )
}

describe('TaskCard', () => {
  it('renders the task title', () => {
    renderCard()
    expect(screen.getByText('Implementar login')).toBeInTheDocument()
  })

  it('renders the project name', () => {
    renderCard({ projectName: 'Sprint 1' })
    expect(screen.getByText(/Sprint 1/)).toBeInTheDocument()
  })

  it('shows "Sem prazo" when due_date is null', () => {
    renderCard()
    expect(screen.getByText('Sem prazo')).toBeInTheDocument()
  })

  it('shows formatted due date when provided', () => {
    renderCard({ task: { ...baseTask, due_date: '2026-06-15' } })
    expect(screen.getByText(/Prazo/)).toBeInTheDocument()
  })

  it('shows priority label', () => {
    renderCard()
    expect(screen.getByText('Alta')).toBeInTheDocument()
  })

  it('shows status label', () => {
    renderCard()
    // Status label appears in the card (may also appear in select options)
    const elements = screen.getAllByText('Aberta')
    expect(elements.length).toBeGreaterThan(0)
  })

  it('shows "Bloqueada" badge when task is blocked', () => {
    renderCard({ task: { ...baseTask, status: 'blocked', is_blocked: true } })
    // "Bloqueada" appears in status label and in the badge span
    const elements = screen.getAllByText('Bloqueada')
    expect(elements.length).toBeGreaterThan(0)
  })

  it('calls onStartFocus when play button is clicked', () => {
    const onStartFocus = vi.fn()
    renderCard({ onStartFocus })
    fireEvent.click(screen.getByLabelText('Iniciar foco'))
    expect(onStartFocus).toHaveBeenCalledWith(baseTask.id)
  })

  it('calls onEdit when edit button is clicked', () => {
    const onEdit = vi.fn()
    renderCard({ onEdit })
    fireEvent.click(screen.getByLabelText('Editar tarefa'))
    expect(onEdit).toHaveBeenCalledWith(baseTask)
  })

  it('calls onDelete when delete button is clicked', () => {
    const onDelete = vi.fn()
    renderCard({ onDelete })
    fireEvent.click(screen.getByLabelText('Excluir tarefa'))
    expect(onDelete).toHaveBeenCalledWith(baseTask)
  })

  it('calls onToggleFavorite when star button is clicked', () => {
    const onToggleFavorite = vi.fn()
    renderCard({ onToggleFavorite })
    fireEvent.click(screen.getByLabelText('Adicionar aos favoritos'))
    expect(onToggleFavorite).toHaveBeenCalledWith(baseTask)
  })

  it('renders board link pointing to correct board', () => {
    renderCard()
    const boardLink = screen.getByLabelText('Ver board')
    expect(boardLink.getAttribute('href')).toBe('/board/10')
  })

  it('shows estimated and actual time', () => {
    renderCard()
    expect(screen.getByText('Est: 30m')).toBeInTheDocument()
    expect(screen.getByText('Real: 0m')).toBeInTheDocument()
  })

  it('shows focus minutes when focus_seconds > 0', () => {
    renderCard({ task: { ...baseTask, focus_seconds: 3600 } })
    expect(screen.getByText('60m foco')).toBeInTheDocument()
  })

  it('calls onQuickStatus when status select changes', () => {
    const onQuickStatus = vi.fn()
    renderCard({ onQuickStatus })
    const select = screen.getByLabelText('Alterar status da tarefa')
    fireEvent.change(select, { target: { value: 'done' } })
    expect(onQuickStatus).toHaveBeenCalledWith(baseTask, 'done')
  })
})
