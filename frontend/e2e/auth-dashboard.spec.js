import { expect, test } from '@playwright/test'

import { login } from './helpers/auth'

test('login leva ao painel com navegação principal disponível', async ({ page }) => {
  await login(page)

  await expect(page.getByRole('navigation', { name: 'Breadcrumbs' })).toContainText('Painel')
  await expect(page.getByRole('link', { name: 'Tarefas', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Configurações', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()
  await expect(page.getByText('Resumo da execução')).toBeVisible()
})