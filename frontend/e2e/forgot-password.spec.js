import { test, expect } from '@playwright/test'

test.describe('Forgot Password page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/auth/forgot-password', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'ok' }) })
    })
    await page.addInitScript(() => {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
    })
    await page.goto('/forgot-password')
  })

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------

  test('renders the page heading', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /esqueceu sua senha/i })).toBeVisible()
  })

  test('renders the email input and submit button', async ({ page }) => {
    await expect(page.locator('#recovery-email')).toBeVisible()
    await expect(page.getByRole('button', { name: /enviar link de recupera/i })).toBeVisible()
  })

  test('shows the back-to-login link', async ({ page }) => {
    await expect(page.getByRole('link', { name: /entrar/i })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Form validation
  // ---------------------------------------------------------------------------

  test('shows required validation error when email is empty', async ({ page }) => {
    await page.getByRole('button', { name: /enviar link de recupera/i }).click()
    await expect(page.getByText(/e-mail e obrigatorio/i)).toBeVisible()
  })

  test('shows invalid email validation error', async ({ page }) => {
    await page.locator('#recovery-email').fill('not-an-email')
    await page.getByRole('button', { name: /enviar link de recupera/i }).click()
    await expect(page.getByText(/e-mail invalido/i)).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Success confirmation
  // ---------------------------------------------------------------------------

  test('shows success confirmation after submitting a valid email', async ({ page }) => {
    await page.locator('#recovery-email').fill('user@example.com')
    await page.getByRole('button', { name: /enviar link de recupera/i }).click()

    await expect(page.getByText('user@example.com')).toBeVisible()
    await expect(page.getByText(/link de redefinicao/i)).toBeVisible()
  })

  test('hides the form after successful submission', async ({ page }) => {
    await page.locator('#recovery-email').fill('user@example.com')
    await page.getByRole('button', { name: /enviar link de recupera/i }).click()

    await expect(page.getByRole('button', { name: /enviar link/i })).not.toBeVisible()
    await expect(page.locator('#recovery-email')).not.toBeVisible()
  })

  test('shows a back-to-login link after successful submission', async ({ page }) => {
    await page.locator('#recovery-email').fill('user@example.com')
    await page.getByRole('button', { name: /enviar link de recupera/i }).click()

    await expect(page.getByRole('link', { name: /voltar para login/i })).toBeVisible()
  })

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------

  test('navigates back to login when the link is clicked', async ({ page }) => {
    await page.getByRole('link', { name: /entrar/i }).click()
    await expect(page).toHaveURL('/login')
  })
})
