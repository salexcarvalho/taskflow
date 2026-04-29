/**
 * Shared route mock helpers for Playwright E2E tests.
 * All API calls are intercepted so tests run without a real backend.
 */

/** Intercept all /api/* requests and return an empty 401 so that the
 *  auth guard redirects unauthenticated pages to /login. */
export async function mockUnauthenticated(page) {
  await page.route(/\/api\//, (route) =>
    route.fulfill({ status: 401, json: { detail: 'Not authenticated' } })
  )
}

/** Mock a successful auth state: /auth/me returns a user, workspace list
 *  returns one workspace, and every other API endpoint returns benign data.
 *  Uses a single catch-all handler with URL inspection for reliable matching. */
export async function mockAuthenticated(page, overrides = {}) {
  const user = {
    id: 1,
    name: 'Demo User',
    email: 'demo@example.com',
    role: 'member',
    is_active: true,
    ...overrides.user,
  }

  const workspace = {
    id: 1,
    name: 'Demo Workspace',
    slug: 'demo',
    owner_id: 1,
    is_active: 1,
    ...overrides.workspace,
  }

  // Seed localStorage so AuthContext considers the user logged-in
  await page.addInitScript(({ token }) => {
    localStorage.setItem('access_token', token)
    localStorage.setItem('refresh_token', token)
  }, { token: 'fake-jwt-token' })

  // Single catch-all handler for all /api/ requests.
  // Uses a regex for reliable matching (avoids glob flakiness with deep paths).
  // Playwright matches the LAST registered route first, so tests can register
  // their own route overrides AFTER calling this function and they will win.
  await page.route(/\/api\//, (route) => {
    const url = route.request().url()

    if (url.includes('/auth/me')) {
      return route.fulfill({ status: 200, json: user })
    }
    if (url.includes('/auth/refresh')) {
      return route.fulfill({
        status: 200,
        json: { access_token: 'fake-jwt-token', refresh_token: 'fake-jwt-token' },
      })
    }
    if (url.includes('/dashboard')) {
      return route.fulfill({
        status: 200,
        json: {
          metrics: { open: 3, in_progress: 2, overdue: 1, done_this_week: 4 },
          running_tasks: [],
          overdue_tasks: [],
          focus_today_seconds: 0,
        },
      })
    }
    if (url.includes('/workspaces')) {
      // Specific sub-routes
      if (url.includes('/settings')) {
        return route.fulfill({
          status: 200,
          json: { workspace_id: 1, name: 'Demo Workspace' },
        })
      }
      if (url.includes('/favorites')) {
        return route.fulfill({ status: 200, json: [] })
      }
      if (url.includes('/members')) {
        return route.fulfill({ status: 200, json: [] })
      }
      // List of workspaces
      return route.fulfill({ status: 200, json: [workspace] })
    }
    if (url.includes('/boards')) {
      return route.fulfill({ status: 200, json: [] })
    }
    if (url.includes('/tasks')) {
      return route.fulfill({
        status: 200,
        json: { items: [], total: 0, page: 1, limit: 20, pages: 0 },
      })
    }
    if (url.includes('/projects')) {
      return route.fulfill({ status: 200, json: [] })
    }
    if (url.includes('/focus')) {
      return route.fulfill({
        status: 200,
        json: url.includes('/active') ? null : { items: [], total: 0, page: 1, limit: 20, pages: 0 },
      })
    }
    if (url.includes('/ai/')) {
      return route.fulfill({ status: 200, json: [] })
    }
    if (url.includes('/rbac')) {
      return route.fulfill({
        status: 200,
        json: { permissions: {}, matrix: {}, role: 'member', capabilities: {} },
      })
    }
    if (url.includes('/audit')) {
      return route.fulfill({
        status: 200,
        json: { items: [], total: 0, page: 1, limit: 20, pages: 0 },
      })
    }
    if (url.includes('/notifications')) {
      return route.fulfill({ status: 200, json: [] })
    }
    if (url.includes('/reports')) {
      return route.fulfill({ status: 200, json: {} })
    }

    // Fallback: empty success
    return route.fulfill({ status: 200, json: [] })
  })
}

