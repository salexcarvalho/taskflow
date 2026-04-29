import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { login } from './helpers/auth'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const sampleLogoPath = path.join(__dirname, 'fixtures', 'logo-sample.svg')

test('upload abre crop do ícone e permite salvar branding', async ({ page }) => {
  await login(page)
  await page.goto('/settings')

  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Branding do workspace' })).toBeVisible()

  await page.locator('#ws-icon').setInputFiles(sampleLogoPath)

  await expect(page.getByRole('heading', { name: 'Recortar ícone do sistema' })).toBeVisible()
  await expect(page.getByText('O ícone é exportado em formato quadrado para sidebar e atalhos do sistema.')).toBeVisible()

  await page.getByRole('button', { name: 'Aplicar recorte' }).click()

  await expect(page.getByAltText('Prévia do ícone')).toBeVisible()

  await page.getByRole('button', { name: 'Salvar branding' }).click()
  await expect(page.getByText('Branding salvo com sucesso.')).toBeVisible()
})