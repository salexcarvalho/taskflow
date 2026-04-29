import { test, expect } from '@playwright/test'
import { mockAuthenticated } from './helpers.js'

test.describe('Boards page', () => {
  // ---------------------------------------------------------------------------
  // Empty state
  // ---------------------------------------------------------------------------

  test('shows empty-state message when there are no boards', async ({ page }) => {
    await mockAuthenticated(page)
    // boards endpoint already returns [] in mockAuthenticated
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Nenhum board disponível.')).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Non-empty state
  // ---------------------------------------------------------------------------

  test('renders board cards when boards are returned by the API', async ({ page }) => {
    await mockAuthenticated(page, {})
    // Override the boards endpoint with actual board data (registered after
    // mockAuthenticated so this handler takes precedence)
    await page.route(/\/api\//, (route) => {
      const url = route.request().url()
      if (!url.includes('/boards')) return route.fallback()
      return route.fulfill({
        status: 200,
        json: [
          { id: 1, name: 'Sprint Board', description: 'Development sprint', columns: [{ id: 1 }, { id: 2 }] },
          { id: 2, name: 'Backlog', description: '', columns: [] },
        ],
      })
    })
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('heading', { name: 'Sprint Board' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible()
  })

  test('shows board description when available', async ({ page }) => {
    await mockAuthenticated(page)
    await page.route(/\/api\//, (route) => {
      const url = route.request().url()
      if (!url.includes('/boards')) return route.fallback()
      return route.fulfill({
        status: 200,
        json: [{ id: 1, name: 'My Board', description: 'A nice board', columns: [] }],
      })
    })
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('A nice board')).toBeVisible()
  })

  test('shows "Sem descrição" when board has no description', async ({ page }) => {
    await mockAuthenticated(page)
    await page.route(/\/api\//, (route) => {
      const url = route.request().url()
      if (!url.includes('/boards')) return route.fallback()
      return route.fulfill({
        status: 200,
        json: [{ id: 1, name: 'No Desc Board', description: null, columns: [] }],
      })
    })
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Sem descrição')).toBeVisible()
  })

  test('shows column count for each board', async ({ page }) => {
    await mockAuthenticated(page)
    await page.route(/\/api\//, (route) => {
      const url = route.request().url()
      if (!url.includes('/boards')) return route.fallback()
      return route.fulfill({
        status: 200,
        json: [{ id: 1, name: 'Sprint', description: '', columns: [{}, {}, {}] }],
      })
    })
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('3 colunas')).toBeVisible()
  })

  test('renders the open-board button for each board', async ({ page }) => {
    await mockAuthenticated(page)
    await page.route(/\/api\//, (route) => {
      const url = route.request().url()
      if (!url.includes('/boards')) return route.fallback()
      return route.fulfill({
        status: 200,
        json: [{ id: 42, name: 'Sprint', description: '', columns: [] }],
      })
    })
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('link', { name: 'Abrir board' })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Heading / branding
  // ---------------------------------------------------------------------------

  test('renders the page heading', async ({ page }) => {
    await mockAuthenticated(page)
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('heading', { name: 'Boards' })).toBeVisible()
  })

  test('has a "Ver tarefas" link', async ({ page }) => {
    await mockAuthenticated(page)
    await page.goto('/boards')
    await page.waitForLoadState('networkidle')

    await expect(page.getByRole('link', { name: /ver tarefas/i })).toBeVisible()
  })
})
