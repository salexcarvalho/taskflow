# Test info

- Name: Dashboard page >> navigates to focus page when "Entrar em modo foco" is clicked
- Location: /home/runner/work/taskflow/taskflow/frontend/e2e/dashboard.spec.js:73:3

# Error details

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('link', { name: /entrar em modo foco/i })
    - locator resolved to <a href="/focus" class="btn inline-flex items-center justify-center gap-2 btn-secondary px-4 py-2.5 text-sm border-white/30 bg-white/20 text-white hover:bg-white/30">Entrar em modo foco</a>
  - attempting click action
    - waiting for element to be visible, enabled and stable
  - element was detached from the DOM, retrying

    at /home/runner/work/taskflow/taskflow/frontend/e2e/dashboard.spec.js:74:68
```

# Test source

```ts
   1 | import { test, expect } from '@playwright/test'
   2 | import { mockAuthenticated } from './helpers.js'
   3 |
   4 | test.describe('Dashboard page', () => {
   5 |   test.beforeEach(async ({ page }) => {
   6 |     await mockAuthenticated(page)
   7 |     await page.goto('/')
   8 |     // Wait until the dashboard content itself is visible (auth + data loading finished)
   9 |     await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()
  10 |   })
  11 |
  12 |   // ---------------------------------------------------------------------------
  13 |   // Rendering
  14 |   // ---------------------------------------------------------------------------
  15 |
  16 |   test('renders the dashboard heading', async ({ page }) => {
  17 |     await expect(page.getByRole('heading', { name: 'Painel de Controle' })).toBeVisible()
  18 |   })
  19 |
  20 |   test('renders the metrics section', async ({ page }) => {
  21 |     await expect(page.getByLabel('Métricas principais')).toBeVisible()
  22 |   })
  23 |
  24 |   test('renders "Tarefas de hoje" card', async ({ page }) => {
  25 |     await expect(page.getByRole('heading', { name: 'Tarefas de hoje' })).toBeVisible()
  26 |   })
  27 |
  28 |   test('renders "Em execução agora" card', async ({ page }) => {
  29 |     await expect(page.getByRole('heading', { name: 'Em execução agora' })).toBeVisible()
  30 |   })
  31 |
  32 |   test('renders "Tarefas atrasadas" card', async ({ page }) => {
  33 |     await expect(page.getByRole('heading', { name: 'Tarefas atrasadas' })).toBeVisible()
  34 |   })
  35 |
  36 |   test('shows empty-state message when no tasks are running', async ({ page }) => {
  37 |     await expect(page.getByText('Nenhuma tarefa em execução.')).toBeVisible()
  38 |   })
  39 |
  40 |   test('shows empty-state message when no overdue tasks', async ({ page }) => {
  41 |     await expect(page.getByText('Sem tarefas atrasadas.')).toBeVisible()
  42 |   })
  43 |
  44 |   test('shows empty-state message for today tasks when none exist', async ({ page }) => {
  45 |     await expect(page.getByText('Sem tarefas de hoje no momento.')).toBeVisible()
  46 |   })
  47 |
  48 |   // ---------------------------------------------------------------------------
  49 |   // CTA buttons
  50 |   // ---------------------------------------------------------------------------
  51 |
  52 |   test('has a link to /tasks', async ({ page }) => {
  53 |     await expect(page.getByRole('link', { name: /ir para tarefas/i })).toBeVisible()
  54 |   })
  55 |
  56 |   test('has a link to /focus', async ({ page }) => {
  57 |     await expect(page.getByRole('link', { name: /entrar em modo foco/i })).toBeVisible()
  58 |   })
  59 |
  60 |   test('has a link to /reports', async ({ page }) => {
  61 |     await expect(page.getByRole('link', { name: /ver relatórios/i })).toBeVisible()
  62 |   })
  63 |
  64 |   // ---------------------------------------------------------------------------
  65 |   // Navigation from dashboard
  66 |   // ---------------------------------------------------------------------------
  67 |
  68 |   test('navigates to tasks page when "Ir para tarefas" is clicked', async ({ page }) => {
  69 |     await page.getByRole('link', { name: /ir para tarefas/i }).click()
  70 |     await expect(page).toHaveURL('/tasks')
  71 |   })
  72 |
  73 |   test('navigates to focus page when "Entrar em modo foco" is clicked', async ({ page }) => {
> 74 |     await page.getByRole('link', { name: /entrar em modo foco/i }).click()
     |                                                                    ^ Error: locator.click: Test timeout of 30000ms exceeded.
  75 |     await expect(page).toHaveURL('/focus')
  76 |   })
  77 | })
  78 |
```