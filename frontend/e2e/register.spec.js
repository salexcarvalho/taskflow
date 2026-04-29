import { test, expect } from '@playwright/test'

test.describe('Register page', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    })
    await page.goto('/register')
  })

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  test('renders the page heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Crie sua conta' })).toBeVisible()
  })

  test('renders the account section with required fields', async ({ page }) => {
    await expect(page.locator('#name')).toBeVisible()
    await expect(page.locator('#email')).toBeVisible()
    await expect(page.locator('#password')).toBeVisible()
  })

  test('renders the workspace name field', async ({ page }) => {
    await expect(page.locator('#workspace_name')).toBeVisible()
  })

  test('renders personal data section fields', async ({ page }) => {
    await expect(page.locator('#cpf')).toBeVisible()
    await expect(page.locator('#phone_primary')).toBeVisible()
  })

  test('renders company data section fields', async ({ page }) => {
    await expect(page.locator('#cnpj')).toBeVisible()
    await expect(page.locator('#legal_name')).toBeVisible()
  })

  test('shows the submit button', async ({ page }) => {
    await expect(page.getByRole('button', { name: /criar conta/i })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Form validation
  // ---------------------------------------------------------------------------

  test('shows required validation error when name is empty', async ({ page }) => {
    await page.getByRole('button', { name: /criar conta/i }).click()
    await expect(page.getByText('Nome é obrigatório.')).toBeVisible()
  })

  test('shows required validation error when email is empty', async ({ page }) => {
    await page.locator('#name').fill('Test User')
    await page.getByRole('button', { name: /criar conta/i }).click()
    await expect(page.getByText('Email é obrigatório.')).toBeVisible()
  })

  test('shows invalid email validation error', async ({ page }) => {
    await page.locator('#name').fill('Test User')
    await page.locator('#email').fill('not-an-email')
    // Disable browser native HTML5 validation so react-hook-form can run
    await page.evaluate(() => { document.querySelector('form').setAttribute('novalidate', '') })
    await page.getByRole('button', { name: /criar conta/i }).click()
    await expect(page.getByText('Email inválido.')).toBeVisible()
  })

  test('shows required validation error when password is empty', async ({ page }) => {
    await page.locator('#name').fill('Test User')
    await page.locator('#email').fill('user@example.com')
    await page.getByRole('button', { name: /criar conta/i }).click()
    await expect(page.getByText('Senha é obrigatória.')).toBeVisible()
  })

  test('shows password too short validation error', async ({ page }) => {
    await page.locator('#name').fill('Test User')
    await page.locator('#email').fill('user@example.com')
    await page.locator('#password').fill('short')
    await page.getByRole('button', { name: /criar conta/i }).click()
    await expect(page.getByText(/pelo menos 8 caracteres/i)).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // API error handling
  // ---------------------------------------------------------------------------

  test('shows API error message when registration fails', async ({ page }) => {
    await page.route('**/auth/register', (route) =>
      route.fulfill({
        status: 400,
        json: { detail: 'E-mail já cadastrado.' },
      })
    )

    await page.locator('#name').fill('Test User')
    await page.locator('#email').fill('existing@example.com')
    await page.locator('#password').fill('validpassword')
    await page.getByRole('button', { name: /criar conta/i }).click()

    await expect(page.getByRole('alert')).toContainText('E-mail já cadastrado.')
  })

  test('shows generic error when API response has no detail', async ({ page }) => {
    await page.route('**/auth/register', (route) =>
      route.fulfill({ status: 500, json: {} })
    )

    await page.locator('#name').fill('Test User')
    await page.locator('#email').fill('user@example.com')
    await page.locator('#password').fill('validpassword')
    await page.getByRole('button', { name: /criar conta/i }).click()

    await expect(page.getByRole('alert')).toContainText(/erro ao criar conta/i)
  })

  // ---------------------------------------------------------------------------
  // Navigation links
  // ---------------------------------------------------------------------------

  test('navigates to login page via the sign-in link', async ({ page }) => {
    await page.getByRole('link', { name: /fazer login/i }).click()
    await expect(page).toHaveURL('/login')
  })
})
