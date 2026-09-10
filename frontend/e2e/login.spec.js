import { test, expect } from '@playwright/test'

test.describe('Login page', () => {
  test.beforeEach(async ({ page }) => {
    // Make sure no auth token is present
    await page.addInitScript(() => {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    })
    await page.goto('/login')
  })

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  test('renders the heading and form fields', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Bem-vindo de volta' })).toBeVisible()
    await expect(page.locator('#login-email')).toBeVisible()
    await expect(page.locator('#login-password')).toBeVisible()
    await expect(page.getByRole('button', { name: /entrar no workspace/i })).toBeVisible()
  })

  test('shows the register link', async ({ page }) => {
    await expect(page.getByRole('link', { name: /cadastre-se grátis/i })).toBeVisible()
  })

  test('shows the forgot-password link', async ({ page }) => {
    await expect(page.getByRole('link', { name: /esqueceu a senha/i })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Form validation
  // ---------------------------------------------------------------------------

  test('shows validation error when email is empty', async ({ page }) => {
    await page.getByRole('button', { name: /entrar no workspace/i }).click()
    await expect(page.getByText('E-mail inválido')).toBeVisible()
  })

  test('shows validation error for invalid email format', async ({ page }) => {
    await page.locator('#login-email').fill('not-an-email')
    await page.getByRole('button', { name: /entrar no workspace/i }).click()
    await expect(page.getByText('E-mail inválido')).toBeVisible()
  })

  test('shows validation error when password is too short', async ({ page }) => {
    await page.locator('#login-email').fill('user@example.com')
    await page.locator('#login-password').fill('short')
    await page.getByRole('button', { name: /entrar no workspace/i }).click()
    await expect(page.getByText(/pelo menos 8 caracteres/i)).toBeVisible()
  })

  test('shows no validation errors when both fields are valid', async ({ page }) => {
    await page.route('**/auth/login', (route) =>
      route.fulfill({ status: 401, json: { detail: 'Credenciais inválidas' } })
    )
    await page.locator('#login-email').fill('user@example.com')
    await page.locator('#login-password').fill('validpassword')
    await page.getByRole('button', { name: /entrar no workspace/i }).click()
    await expect(page.getByText('E-mail inválido')).not.toBeVisible()
    await expect(page.getByText(/pelo menos 8 caracteres/i)).not.toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Toggle password visibility
  // ---------------------------------------------------------------------------

  test('toggles password visibility when the eye button is clicked', async ({ page }) => {
    const passwordInput = page.locator('#login-password')
    await expect(passwordInput).toHaveAttribute('type', 'password')

    await page.getByRole('button', { name: /mostrar senha/i }).click()
    await expect(passwordInput).toHaveAttribute('type', 'text')

    await page.getByRole('button', { name: /ocultar senha/i }).click()
    await expect(passwordInput).toHaveAttribute('type', 'password')
  })

  // ---------------------------------------------------------------------------
  // API error handling
  // ---------------------------------------------------------------------------

  test('shows API error message on failed login', async ({ page }) => {
    await page.route('**/auth/login', (route) =>
      route.fulfill({ status: 401, json: { detail: 'Credenciais inválidas' } })
    )
    await page.locator('#login-email').fill('user@example.com')
    await page.locator('#login-password').fill('wrongpassword')
    await page.getByRole('button', { name: /entrar no workspace/i }).click()
    await expect(page.getByRole('alert')).toContainText('Credenciais inválidas')
  })

  test('shows generic error when API response has no detail', async ({ page }) => {
    await page.route('**/auth/login', (route) =>
      route.fulfill({ status: 500, json: {} })
    )
    await page.locator('#login-email').fill('user@example.com')
    await page.locator('#login-password').fill('validpassword')
    await page.getByRole('button', { name: /entrar no workspace/i }).click()
    await expect(page.getByRole('alert')).toContainText(/não foi possível fazer login/i)
  })

  // ---------------------------------------------------------------------------
  // Successful login
  // ---------------------------------------------------------------------------

  test('redirects to dashboard on successful login', async ({ page }) => {
    await page.route('**/auth/login', (route) =>
      route.fulfill({
        status: 200,
        json: { access_token: 'fake-jwt', refresh_token: 'fake-refresh' },
      })
    )
    await page.route('**/auth/me', (route) =>
      route.fulfill({
        status: 200,
        json: { id: 1, name: 'Demo', email: 'user@example.com', role: 'member', is_active: true },
      })
    )
    await page.route('**/workspaces**', (route) =>
      route.fulfill({ status: 200, json: [{ id: 1, name: 'WS', slug: 'ws', owner_id: 1, is_active: 1 }] })
    )
    await page.route('**/dashboard**', (route) =>
      route.fulfill({
        status: 200,
        json: { metrics: { open: 0, in_progress: 0, overdue: 0, done_this_week: 0 }, running_tasks: [], overdue_tasks: [], focus_today_seconds: 0 },
      })
    )
    await page.route('**/tasks**', (route) =>
      route.fulfill({ status: 200, json: { items: [], total: 0 } })
    )
    await page.route('**/focus/**', (route) => route.fulfill({ status: 200, json: null }))
    await page.route('**/ai/**', (route) => route.fulfill({ status: 200, json: [] }))
    await page.route('**/notifications**', (route) => route.fulfill({ status: 200, json: [] }))

    await page.locator('#login-email').fill('user@example.com')
    await page.locator('#login-password').fill('validpassword')
    await page.getByRole('button', { name: /entrar no workspace/i }).click()

    await expect(page).toHaveURL('/')
  })

  // ---------------------------------------------------------------------------
  // Navigation links
  // ---------------------------------------------------------------------------

  test('navigates to the register page via the sign-up link', async ({ page }) => {
    await page.getByRole('link', { name: /cadastre-se grátis/i }).click()
    await expect(page).toHaveURL('/register')
  })

  test('navigates to the forgot-password page via its link', async ({ page }) => {
    await page.getByRole('link', { name: /esqueceu a senha/i }).click()
    await expect(page).toHaveURL('/forgot-password')
  })
})
