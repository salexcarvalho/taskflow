# Test info

- Name: Login page >> redirects to dashboard on successful login
- Location: /home/runner/work/taskflow/taskflow/frontend/e2e/login.spec.js:108:3

# Error details

```
Error: Timed out 5000ms waiting for expect(locator).toHaveURL(expected)

Locator: locator(':root')
Expected string: "http://localhost:4173/"
Received string: "http://localhost:4173/login"
Call log:
  - expect.toHaveURL with timeout 5000ms
  - waiting for locator(':root')
    9 × locator resolved to <html lang="pt-BR" data-theme="light">…</html>
      - unexpected value "http://localhost:4173/login"

    at /home/runner/work/taskflow/taskflow/frontend/e2e/login.spec.js:141:24
```

# Page snapshot

```yaml
- paragraph: O Arquiteto Fluido
- heading "Domine seu fluxo criativo." [level=1]
- paragraph: “A melhor maneira de começar é parar de falar e começar a fazer.”
- paragraph: "- Metodologia Flow"
- paragraph: Taskflow Ecosystem v2.4
- term: Boards ativos
- definition: 12+
- term: Tarefas rastreadas
- definition: 1.3k
- term: Fluxos em andamento
- definition: "24"
- text: TF
- heading "Bem-vindo de volta" [level=2]
- paragraph: Insira suas credenciais para acessar seu workspace.
- text: E-mail
- textbox "E-mail"
- text: Senha
- link "Esqueceu a senha?":
  - /url: /forgot-password
- textbox "Senha"
- button "Mostrar senha"
- button "Entrar no Workspace"
- text: ou continue com
- button "Google" [disabled]
- button "Apple" [disabled]
- paragraph:
  - text: Não tem conta?
  - link "Cadastre-se grátis":
    - /url: /register
- paragraph: "Demo: salexcarvalho@gmail.com / admin123"
- contentinfo: POLÍTICA DE PRIVACIDADE•TERMOS DE SERVIÇO•© 2026 TASKFLOW
```

# Test source

```ts
   41 |   test('shows validation error for invalid email format', async ({ page }) => {
   42 |     await page.locator('#login-email').fill('not-an-email')
   43 |     await page.getByRole('button', { name: /entrar no workspace/i }).click()
   44 |     await expect(page.getByText('E-mail inválido')).toBeVisible()
   45 |   })
   46 |
   47 |   test('shows validation error when password is too short', async ({ page }) => {
   48 |     await page.locator('#login-email').fill('user@example.com')
   49 |     await page.locator('#login-password').fill('short')
   50 |     await page.getByRole('button', { name: /entrar no workspace/i }).click()
   51 |     await expect(page.getByText(/pelo menos 8 caracteres/i)).toBeVisible()
   52 |   })
   53 |
   54 |   test('shows no validation errors when both fields are valid', async ({ page }) => {
   55 |     await page.route('**/auth/login', (route) =>
   56 |       route.fulfill({ status: 401, json: { detail: 'Credenciais inválidas' } })
   57 |     )
   58 |     await page.locator('#login-email').fill('user@example.com')
   59 |     await page.locator('#login-password').fill('validpassword')
   60 |     await page.getByRole('button', { name: /entrar no workspace/i }).click()
   61 |     await expect(page.getByText('E-mail inválido')).not.toBeVisible()
   62 |     await expect(page.getByText(/pelo menos 8 caracteres/i)).not.toBeVisible()
   63 |   })
   64 |
   65 |   // ---------------------------------------------------------------------------
   66 |   // Toggle password visibility
   67 |   // ---------------------------------------------------------------------------
   68 |
   69 |   test('toggles password visibility when the eye button is clicked', async ({ page }) => {
   70 |     const passwordInput = page.locator('#login-password')
   71 |     await expect(passwordInput).toHaveAttribute('type', 'password')
   72 |
   73 |     await page.getByRole('button', { name: /mostrar senha/i }).click()
   74 |     await expect(passwordInput).toHaveAttribute('type', 'text')
   75 |
   76 |     await page.getByRole('button', { name: /ocultar senha/i }).click()
   77 |     await expect(passwordInput).toHaveAttribute('type', 'password')
   78 |   })
   79 |
   80 |   // ---------------------------------------------------------------------------
   81 |   // API error handling
   82 |   // ---------------------------------------------------------------------------
   83 |
   84 |   test('shows API error message on failed login', async ({ page }) => {
   85 |     await page.route('**/auth/login', (route) =>
   86 |       route.fulfill({ status: 401, json: { detail: 'Credenciais inválidas' } })
   87 |     )
   88 |     await page.locator('#login-email').fill('user@example.com')
   89 |     await page.locator('#login-password').fill('wrongpassword')
   90 |     await page.getByRole('button', { name: /entrar no workspace/i }).click()
   91 |     await expect(page.getByRole('alert')).toContainText('Credenciais inválidas')
   92 |   })
   93 |
   94 |   test('shows generic error when API response has no detail', async ({ page }) => {
   95 |     await page.route('**/auth/login', (route) =>
   96 |       route.fulfill({ status: 500, json: {} })
   97 |     )
   98 |     await page.locator('#login-email').fill('user@example.com')
   99 |     await page.locator('#login-password').fill('validpassword')
  100 |     await page.getByRole('button', { name: /entrar no workspace/i }).click()
  101 |     await expect(page.getByRole('alert')).toContainText(/não foi possível fazer login/i)
  102 |   })
  103 |
  104 |   // ---------------------------------------------------------------------------
  105 |   // Successful login
  106 |   // ---------------------------------------------------------------------------
  107 |
  108 |   test('redirects to dashboard on successful login', async ({ page }) => {
  109 |     await page.route('**/auth/login', (route) =>
  110 |       route.fulfill({
  111 |         status: 200,
  112 |         json: { access_token: 'fake-jwt', refresh_token: 'fake-refresh' },
  113 |       })
  114 |     )
  115 |     await page.route('**/auth/me', (route) =>
  116 |       route.fulfill({
  117 |         status: 200,
  118 |         json: { id: 1, name: 'Demo', email: 'user@example.com', role: 'member', is_active: true },
  119 |       })
  120 |     )
  121 |     await page.route('**/workspaces**', (route) =>
  122 |       route.fulfill({ status: 200, json: [{ id: 1, name: 'WS', slug: 'ws', owner_id: 1, is_active: 1 }] })
  123 |     )
  124 |     await page.route('**/dashboard**', (route) =>
  125 |       route.fulfill({
  126 |         status: 200,
  127 |         json: { metrics: { open: 0, in_progress: 0, overdue: 0, done_this_week: 0 }, running_tasks: [], overdue_tasks: [], focus_today_seconds: 0 },
  128 |       })
  129 |     )
  130 |     await page.route('**/tasks**', (route) =>
  131 |       route.fulfill({ status: 200, json: { items: [], total: 0 } })
  132 |     )
  133 |     await page.route('**/focus/**', (route) => route.fulfill({ status: 200, json: null }))
  134 |     await page.route('**/ai/**', (route) => route.fulfill({ status: 200, json: [] }))
  135 |     await page.route('**/notifications**', (route) => route.fulfill({ status: 200, json: [] }))
  136 |
  137 |     await page.locator('#login-email').fill('user@example.com')
  138 |     await page.locator('#login-password').fill('validpassword')
  139 |     await page.getByRole('button', { name: /entrar no workspace/i }).click()
  140 |
> 141 |     await expect(page).toHaveURL('/')
      |                        ^ Error: Timed out 5000ms waiting for expect(locator).toHaveURL(expected)
  142 |   })
  143 |
  144 |   // ---------------------------------------------------------------------------
  145 |   // Navigation links
  146 |   // ---------------------------------------------------------------------------
  147 |
  148 |   test('navigates to the register page via the sign-up link', async ({ page }) => {
  149 |     await page.getByRole('link', { name: /cadastre-se grátis/i }).click()
  150 |     await expect(page).toHaveURL('/register')
  151 |   })
  152 |
  153 |   test('navigates to the forgot-password page via its link', async ({ page }) => {
  154 |     await page.getByRole('link', { name: /esqueceu a senha/i }).click()
  155 |     await expect(page).toHaveURL('/forgot-password')
  156 |   })
  157 | })
  158 |
```