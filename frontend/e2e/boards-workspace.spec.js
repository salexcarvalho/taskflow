import { expect, test } from '@playwright/test'

import { login } from './helpers/auth'

test('workspace seedado exibe board e colunas operacionais', async ({ page }) => {
  await login(page, { workspaceName: 'Acme Workspace' })
  await page.goto('/boards')

  await expect(page.getByRole('heading', { name: 'Quadros' })).toBeVisible()
  await expect(page.locator('#sidebar-workspace option:checked')).toHaveText('Acme Workspace')
  await expect(page.getByText('Operação do Cliente Teste')).toBeVisible()

  await page.getByRole('link', { name: 'Abrir quadro' }).click()

  await expect(page.getByRole('heading', { name: 'Operação do Cliente Teste' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Bloqueado' })).toBeVisible()
  await expect(page.getByText('Mapear jornada do Cliente Teste')).toBeVisible()
  await expect(page.getByText('Desbloquear webhook de cobrança')).toBeVisible()
})