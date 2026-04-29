/**
 * Unit tests for the API layer (axios mocks).
 * Tests cover tasks, boards, and notifications modules.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import axios from 'axios'

// ── Mock axios ──────────────────────────────────────────────────────────────
vi.mock('axios', async () => {
  const mockInstance = {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
    defaults: { baseURL: '/api/v1' },
  }
  return {
    default: {
      create: vi.fn(() => mockInstance),
      post: vi.fn(),
    },
    ...{ _mockInstance: mockInstance },
  }
})

// Get the mock instance created by axios.create()
const getAxiosMock = async () => {
  const axiosModule = await import('axios')
  return axiosModule.default.create()
}

// ── Tasks API ───────────────────────────────────────────────────────────────
describe('tasks API', () => {
  let mockApi
  let tasksModule

  beforeEach(async () => {
    vi.resetModules()
    mockApi = await getAxiosMock()
    tasksModule = await import('../api/tasks.js')
  })

  it('getTasks calls GET /tasks with given params', async () => {
    const mockData = { items: [], total: 0 }
    mockApi.get.mockResolvedValueOnce({ data: mockData })

    const result = await tasksModule.getTasks({ status: 'open' })

    expect(mockApi.get).toHaveBeenCalledWith('/tasks', { params: { status: 'open' } })
    expect(result).toEqual(mockData)
  })

  it('getTask calls GET /tasks/:id', async () => {
    const mockTask = { id: 1, title: 'Test Task', status: 'open' }
    mockApi.get.mockResolvedValueOnce({ data: mockTask })

    const result = await tasksModule.getTask(1)

    expect(mockApi.get).toHaveBeenCalledWith('/tasks/1')
    expect(result).toEqual(mockTask)
  })

  it('createTask calls POST /tasks with data', async () => {
    const payload = { title: 'New Task', board_id: 1 }
    const mockTask = { id: 2, ...payload, status: 'open' }
    mockApi.post.mockResolvedValueOnce({ data: mockTask })

    const result = await tasksModule.createTask(payload)

    expect(mockApi.post).toHaveBeenCalledWith('/tasks', payload)
    expect(result).toEqual(mockTask)
  })

  it('updateTask calls PATCH /tasks/:id with data', async () => {
    const updates = { status: 'done' }
    const mockTask = { id: 1, title: 'Test Task', status: 'done' }
    mockApi.patch.mockResolvedValueOnce({ data: mockTask })

    const result = await tasksModule.updateTask(1, updates)

    expect(mockApi.patch).toHaveBeenCalledWith('/tasks/1', updates)
    expect(result).toEqual(mockTask)
  })

  it('deleteTask calls DELETE /tasks/:id', async () => {
    mockApi.delete.mockResolvedValueOnce({ data: { message: 'Tarefa excluída' } })

    const result = await tasksModule.deleteTask(1)

    expect(mockApi.delete).toHaveBeenCalledWith('/tasks/1')
    expect(result).toEqual({ message: 'Tarefa excluída' })
  })

  it('moveTask calls PATCH /tasks/:id/move', async () => {
    const moveData = { column_id: 3, position: 0 }
    const mockTask = { id: 1, column_id: 3 }
    mockApi.patch.mockResolvedValueOnce({ data: mockTask })

    const result = await tasksModule.moveTask(1, moveData)

    expect(mockApi.patch).toHaveBeenCalledWith('/tasks/1/move', moveData)
    expect(result).toEqual(mockTask)
  })
})

// ── Boards API ───────────────────────────────────────────────────────────────
describe('boards API', () => {
  let mockApi
  let boardsModule

  beforeEach(async () => {
    vi.resetModules()
    mockApi = await getAxiosMock()
    boardsModule = await import('../api/boards.js')
  })

  it('getBoards calls GET /boards', async () => {
    const mockBoards = [{ id: 1, name: 'Sprint Board' }]
    mockApi.get.mockResolvedValueOnce({ data: mockBoards })

    const result = await boardsModule.getBoards()

    expect(mockApi.get).toHaveBeenCalledWith('/boards')
    expect(result).toEqual(mockBoards)
  })

  it('createBoard calls POST /boards with data', async () => {
    const payload = { name: 'New Board' }
    const mockBoard = { id: 2, ...payload }
    mockApi.post.mockResolvedValueOnce({ data: mockBoard })

    const result = await boardsModule.createBoard(payload)

    expect(mockApi.post).toHaveBeenCalledWith('/boards', payload)
    expect(result).toEqual(mockBoard)
  })

  it('deleteBoard calls DELETE /boards/:id', async () => {
    mockApi.delete.mockResolvedValueOnce({ data: { message: 'Board excluído' } })

    const result = await boardsModule.deleteBoard(1)

    expect(mockApi.delete).toHaveBeenCalledWith('/boards/1')
    expect(result).toEqual({ message: 'Board excluído' })
  })

  it('addColumn calls POST /boards/:id/columns', async () => {
    const colData = { name: 'Done', position: 3, color: '#10B981' }
    const mockBoard = { id: 1, columns: [colData] }
    mockApi.post.mockResolvedValueOnce({ data: mockBoard })

    const result = await boardsModule.addColumn(1, colData)

    expect(mockApi.post).toHaveBeenCalledWith('/boards/1/columns', colData)
    expect(result).toEqual(mockBoard)
  })
})

// ── Notifications API ────────────────────────────────────────────────────────
describe('notifications API', () => {
  let mockApi
  let notificationsModule

  beforeEach(async () => {
    vi.resetModules()
    mockApi = await getAxiosMock()
    notificationsModule = await import('../api/notifications.js')
  })

  it('getNotifications calls GET /notifications with workspace_id', async () => {
    const mockResp = { items: [], total: 0, unread_count: 0 }
    mockApi.get.mockResolvedValueOnce({ data: mockResp })

    const result = await notificationsModule.getNotifications(5)

    expect(mockApi.get).toHaveBeenCalledWith('/notifications', {
      params: { workspace_id: 5 },
    })
    expect(result).toEqual(mockResp)
  })

  it('markNotificationRead calls PATCH /notifications/:id/read', async () => {
    const mockNotif = { id: 1, is_read: true }
    mockApi.patch.mockResolvedValueOnce({ data: mockNotif })

    const result = await notificationsModule.markNotificationRead(1, 5)

    expect(mockApi.patch).toHaveBeenCalledWith('/notifications/1/read', null, {
      params: { workspace_id: 5 },
    })
    expect(result).toEqual(mockNotif)
  })

  it('markAllNotificationsRead calls POST /notifications/mark-all-read', async () => {
    const mockResp = { updated: 3 }
    mockApi.post.mockResolvedValueOnce({ data: mockResp })

    const result = await notificationsModule.markAllNotificationsRead(5)

    expect(mockApi.post).toHaveBeenCalledWith('/notifications/mark-all-read', null, {
      params: { workspace_id: 5 },
    })
    expect(result).toEqual(mockResp)
  })
})
