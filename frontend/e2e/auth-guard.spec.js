import { test, expect } from '@playwright/test'
import { mockAuthenticated } from './helpers.js'

test.describe('Auth guard', () => {
  // ---------------------------------------------------------------------------
  // Unauthenticated access should redirect to /login
  // ---------------------------------------------------------------------------

  const protectedPaths = ['/boards', '/tasks', '/projects', '/focus', '/reports', '/settings', '/account']

  for (const path of protectedPaths) {
    test(`redirects unauthenticated user from ${path} to /login`, async ({ page }) => {
      // No token in storage — auth/me returns 401
      await page.addInitScript(() => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
      })
      await page.route(/\/api\//, (route) =>
        route.fulfill({ status: 401, json: { detail: 'Unauthorized' } })
      )

      await page.goto(path)
      await expect(page).toHaveURL('/login')
    })
  }

  // ---------------------------------------------------------------------------
  // Public routes must stay accessible without authentication
  // ---------------------------------------------------------------------------

  test('login page is accessible without authentication', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    })
    await page.goto('/login')
    await expect(page).toHaveURL('/login')
    await expect(page.getByRole('heading', { name: /bem-vindo de volta/i })).toBeVisible()
  })

  test('register page is accessible without authentication', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    })
    await page.goto('/register')
    await expect(page).toHaveURL('/register')
    await expect(page.getByRole('heading', { name: 'Crie sua conta' })).toBeVisible()
  })

  test('forgot-password page is accessible without authentication', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    })
    await page.goto('/forgot-password')
    await expect(page).toHaveURL('/forgot-password')
    await expect(page.getByRole('heading', { name: /esqueceu sua senha/i })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Authenticated users should not be redirected away from protected routes
  // ---------------------------------------------------------------------------

  test('authenticated user stays on the dashboard', async ({ page }) => {
    await mockAuthenticated(page)
    await page.goto('/')
    // Should NOT be redirected to /login
    await expect(page).not.toHaveURL('/login')
  })
})
