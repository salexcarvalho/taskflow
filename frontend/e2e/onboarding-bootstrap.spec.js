import { expect, test } from '@playwright/test'

import { completeBootstrapOnboarding, signIn } from './helpers/auth'

const BOOTSTRAP_EMAIL = process.env.PLAYWRIGHT_BOOTSTRAP_EMAIL || 'salexcarvalho@gmail.com'
const BOOTSTRAP_PASSWORD = process.env.PLAYWRIGHT_BOOTSTRAP_PASSWORD || 'Taskflow123!'

test('bootstrap onboarding exibe planos e permite seguir para o painel', async ({ page }) => {
  await signIn(page, { email: BOOTSTRAP_EMAIL, password: BOOTSTRAP_PASSWORD })
  await page.goto('/onboarding/plans?new=1&source=bootstrap')

  await expect(page).toHaveURL(/onboarding\/plans/)
  await expect(page.getByText('Bem-vindo ao TaskFlow!')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Escolha seu plano' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar e configurar depois' })).toBeVisible()

  await completeBootstrapOnboarding(page)

  await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()
})