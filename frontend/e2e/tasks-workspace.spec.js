import { expect, test } from '@playwright/test'

import { login } from './helpers/auth'

test('workspace seedado lista tarefas e aplica busca', async ({ page }) => {
  await login(page, { workspaceName: 'Acme Workspace' })
  await page.goto('/tasks')

  const taskList = page.getByRole('region', { name: 'Lista de tarefas' })

  await expect(page.getByRole('heading', { name: 'Gestão de Fluxo' })).toBeVisible()
  await expect(page.locator('#sidebar-workspace option:checked')).toHaveText('Acme Workspace')
  await expect(taskList).toContainText('Mapear jornada do Cliente Teste')
  await expect(taskList).toContainText('Desbloquear webhook de cobrança')

  await page.getByRole('textbox', { name: 'Buscar tarefa' }).fill('Desbloquear webhook')

  await expect(taskList).toContainText('Desbloquear webhook de cobrança')
  await expect(taskList).not.toContainText('Mapear jornada do Cliente Teste')
})