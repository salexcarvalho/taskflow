import { expect, test } from '@playwright/test'

import { login } from './helpers/auth'

test('inbox de notificações permite marcar uma e todas como lidas', async ({ page }) => {
  await login(page, { workspaceName: 'Acme Workspace' })

  const bell = page.getByRole('button', { name: 'Notificações' })
  await expect(bell).toBeVisible()
  await expect(bell.locator('span')).toBeVisible()

  await bell.click()
  await expect(page.getByText('Bloqueio detectado no webhook')).toBeVisible()
  await expect(page.getByText('Fatura processada no ambiente de teste')).toBeVisible()

  await page.getByRole('button', { name: 'Marcar lida' }).first().click()
  await expect(page.getByRole('button', { name: 'Marcar lida' })).toHaveCount(1)

  await page.getByRole('button', { name: 'Marcar todas como lidas' }).click()
  await expect(page.getByRole('button', { name: 'Marcar lida' })).toHaveCount(0)
  await expect(bell.locator('span')).toHaveCount(0)
})

test('auditoria renderiza logs seedados e aplica filtros principais', async ({ page }) => {
  await login(page, { workspaceName: 'Acme Workspace' })
  await page.goto('/settings/logs-auditoria')

  await expect(page.getByRole('heading', { name: 'Logs e Auditoria' })).toBeVisible()
  await expect(page.getByText('task.updated')).toBeVisible()
  await expect(page.getByText('workspace.role.created')).toBeVisible()

  await page.getByPlaceholder('Buscar').fill('minutes_persisted')
  await expect(page.getByText('task.updated')).toBeVisible()
  await expect(page.getByText('workspace.role.created')).not.toBeVisible()

  await page.getByPlaceholder('Buscar').fill('')
  await page.locator('select.input').nth(1).selectOption('task')
  await expect(page.getByText('task.updated')).toBeVisible()
  await expect(page.getByText('workspace.role.created')).not.toBeVisible()

  const today = new Date().toISOString().slice(0, 10)
  await page.locator('input[type="date"]').first().fill(today)
  await page.locator('input[type="date"]').nth(1).fill(today)
  await expect(page.getByText('task.updated')).toBeVisible()

  await expect(page.getByText(/Página 1 de/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Anterior' })).toBeDisabled()
})
