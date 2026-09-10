import { test, expect } from '@playwright/test'
import { mockAuthenticated } from './helpers.js'

test.describe('Dashboard page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticated(page)
    await page.goto('/')
    // Wait until the dashboard content itself is visible (auth + data loading finished)
    await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  test('renders the dashboard heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()
  })

  test('renders the metrics section', async ({ page }) => {
    await expect(page.getByLabel('Métricas principais')).toBeVisible()
  })

  test('renders "Tarefas de hoje" card', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Tarefas de hoje' })).toBeVisible()
  })

  test('renders "Em execução agora" card', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Em execução agora' })).toBeVisible()
  })

  test('renders "Tarefas atrasadas" card', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Tarefas atrasadas' })).toBeVisible()
  })

  test('shows empty-state message when no tasks are running', async ({ page }) => {
    await expect(page.getByText('Nenhuma tarefa em execução.')).toBeVisible()
  })

  test('shows empty-state message when no overdue tasks', async ({ page }) => {
    await expect(page.getByText('Sem tarefas atrasadas.')).toBeVisible()
  })

  test('shows empty-state message for today tasks when none exist', async ({ page }) => {
    await expect(page.getByText('Sem tarefas de hoje no momento.')).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // CTA buttons
  // ---------------------------------------------------------------------------

  test('has a link to /tasks', async ({ page }) => {
    await expect(page.getByRole('link', { name: /ir para tarefas/i })).toBeVisible()
  })

  test('has a link to /focus', async ({ page }) => {
    await expect(page.getByRole('link', { name: /entrar em modo foco/i })).toBeVisible()
  })

  test('has a link to /reports', async ({ page }) => {
    await expect(page.getByRole('link', { name: /ver relatórios/i })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Navigation from dashboard
  // ---------------------------------------------------------------------------

  test('navigates to tasks page when "Ir para tarefas" is clicked', async ({ page }) => {
    await page.getByRole('link', { name: /ir para tarefas/i }).click()
    await expect(page).toHaveURL('/tasks')
  })

  test('navigates to focus page when "Entrar em modo foco" is clicked', async ({ page }) => {
    await page.getByRole('link', { name: /entrar em modo foco/i }).click()
    await expect(page).toHaveURL('/focus')
  })
})
