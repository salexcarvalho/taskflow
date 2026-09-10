import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import TaskCard from '../components/tasks/TaskCard'

function renderTaskCard(overrides = {}) {
  const onToggleFavorite = vi.fn()
  const onStartFocus = vi.fn()
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  const onQuickStatus = vi.fn()

  const task = {
    id: 42,
    title: 'Preparar kick-off',
    status: 'blocked',
    priority: 'high',
    focus_seconds: 1500,
    estimated_time_minutes: 90,
    actual_time_minutes: 35,
    due_date: '2026-04-30T00:00:00.000Z',
    board_id: 7,
    is_blocked: true,
    ...overrides,
  }

  render(
    <MemoryRouter>
      <TaskCard
        task={task}
        boardName={overrides.boardName}
        projectName={overrides.projectName}
        favorite={Boolean(overrides.favorite)}
        onToggleFavorite={onToggleFavorite}
        onStartFocus={onStartFocus}
        onEdit={onEdit}
        onDelete={onDelete}
        onQuickStatus={onQuickStatus}
      />
    </MemoryRouter>
  )

  return { task, onToggleFavorite, onStartFocus, onEdit, onDelete, onQuickStatus }
}

describe('TaskCard', () => {
  it('renderiza metadados e fallbacks corretamente', () => {
    renderTaskCard({ boardName: 'Operação', projectName: '', favorite: false })

    expect(screen.getByText('Preparar kick-off')).toBeInTheDocument()
    expect(screen.getByText('Operação / Sem projeto')).toBeInTheDocument()
    expect(screen.getAllByText('Bloqueada').length).toBeGreaterThan(1)
    expect(screen.getByText('Alta')).toBeInTheDocument()
    expect(screen.getByText('25m foco')).toBeInTheDocument()
    expect(screen.getByText('Est: 90m')).toBeInTheDocument()
    expect(screen.getByText('Real: 35m')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver board' })).toHaveAttribute('href', '/board/7')
  })

  it('dispara callbacks das ações rápidas', () => {
    const { task, onToggleFavorite, onStartFocus, onEdit, onDelete, onQuickStatus } = renderTaskCard({
      boardName: 'Produto',
      projectName: 'Sistema Web',
      favorite: true,
    })

    fireEvent.click(screen.getByRole('button', { name: 'Remover dos favoritos' }))
    expect(onToggleFavorite).toHaveBeenCalledWith(task)

    fireEvent.click(screen.getByRole('button', { name: 'Iniciar foco' }))
    expect(onStartFocus).toHaveBeenCalledWith(42)

    fireEvent.click(screen.getByRole('button', { name: 'Editar tarefa' }))
    expect(onEdit).toHaveBeenCalledWith(task)

    fireEvent.click(screen.getByRole('button', { name: 'Excluir tarefa' }))
    expect(onDelete).toHaveBeenCalledWith(task)

    fireEvent.change(screen.getByLabelText('Alterar status da tarefa'), { target: { value: 'done' } })
    expect(onQuickStatus).toHaveBeenCalledWith(task, 'done')
  })
})
