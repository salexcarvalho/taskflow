import { expect } from '@playwright/test'

const E2E_EMAIL = process.env.PLAYWRIGHT_E2E_EMAIL || 'owner@acme.com'
const E2E_PASSWORD = process.env.PLAYWRIGHT_E2E_PASSWORD || 'Taskflow123!'
const DEFAULT_WORKSPACE = process.env.PLAYWRIGHT_E2E_WORKSPACE || 'Acme Workspace'

export async function signIn(page, { email = E2E_EMAIL, password = E2E_PASSWORD } = {}) {
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: 'Entrar no workspace' }).click()

  await page.waitForURL(/(dashboard|onboarding\/plans)/)

  return page.url()
}

export async function completeBootstrapOnboarding(page) {
  await expect(page.getByRole('heading', { name: 'Escolha seu plano' })).toBeVisible()
  await page.getByRole('button', { name: 'Continuar e configurar depois' }).click()
  await page.waitForURL('**/dashboard')
}

export async function ensureWorkspace(page, workspaceName = DEFAULT_WORKSPACE) {
  const workspaceSelect = page.locator('#sidebar-workspace')
  await expect(workspaceSelect).toBeVisible()
  await workspaceSelect.selectOption({ label: workspaceName })
  await expect(page.locator('#sidebar-workspace option:checked')).toHaveText(workspaceName)
}

export async function login(page, { workspaceName = null } = {}) {
  await signIn(page)

  if (page.url().includes('/onboarding/plans')) {
    await completeBootstrapOnboarding(page)
  }

  await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()

  if (workspaceName) {
    await ensureWorkspace(page, workspaceName)
  }
}