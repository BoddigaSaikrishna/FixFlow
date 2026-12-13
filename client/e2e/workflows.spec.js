import { expect, test } from '@playwright/test'

const userId = 'user-reporter-1'
const issueId = 'issue-visible-1'
const csrfToken = 'playwright-csrf-token'

function createIssue() {
  return {
    id: issueId,
    title: 'Leaking pump in north wing',
    description: 'Water is leaking from the pump near the north wing.',
    category: 'Plumbing',
    priority: 'High',
    status: 'Open',
    reporter: { id: userId, name: 'Avery Reporter' },
    assignedTechnician: null,
    dueDate: null,
    tags: [],
    createdAt: '2026-01-02T10:00:00.000Z',
    updatedAt: '2026-01-02T10:00:00.000Z',
  }
}

function createUser() {
  return {
    id: userId,
    name: 'Avery Reporter',
    email: 'avery@example.test',
    role: 'Reporter',
    notificationPreferences: {
      assignments: true,
      statusChanges: true,
      comments: true,
    },
  }
}

async function installApi(page) {
  const state = {
    user: createUser(),
    csrfToken,
    csrfSession: '',
    notifications: [{
      id: 'notification-1',
      issueId,
      issueTitle: 'Leaking pump in north wing',
      type: 'status_change',
      createdAt: '2026-01-03T10:00:00.000Z',
      readAt: null,
    }],
    requests: [],
  }
  const issue = createIssue()
  const counts = {
    total: 1,
    open: 1,
    inProgress: 0,
    resolved: 0,
    closed: 0,
    highPriority: 1,
    criticalPriority: 0,
    createdInPeriod: 1,
  }
  const apiCookieUrl = 'http://127.0.0.1:5000'

  async function setCookie(name, value) {
    await page.context().addCookies([{
      name,
      value,
      url: apiCookieUrl,
      httpOnly: true,
      sameSite: 'Lax',
    }])
  }

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api/, '')
    const method = request.method()
    const headers = request.headers()
    const cookieHeader = headers.cookie || ''
    const json = (body, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

    state.requests.push({ method, path, headers, postData: request.postData() })

    if (path === '/auth/csrf' && method === 'GET') {
      if (!cookieHeader.includes(`fixflow_csrf_session=${state.csrfSession}`)) {
        state.csrfSession = 'csrf-session-before-login'
        state.csrfToken = csrfToken
        await setCookie('fixflow_csrf_session', state.csrfSession)
        await setCookie('fixflow_csrf', state.csrfToken)
      }
      return json({ csrfToken: state.csrfToken })
    }
    if (path === '/auth/me' && method === 'GET') {
      return cookieHeader.includes('fixflow_token=e2e-session')
        ? json({ user: state.user })
        : json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in.' } }, 401)
    }
    if (path === '/auth/login' && method === 'POST') {
      if (
        headers['x-csrf-token'] !== state.csrfToken ||
        !cookieHeader.includes(`fixflow_csrf=${state.csrfToken}`) ||
        !cookieHeader.includes(`fixflow_csrf_session=${state.csrfSession}`)
      ) {
        return json({ error: { code: 'CSRF_INVALID', message: 'CSRF validation failed.' } }, 403)
      }
      state.csrfSession = 'csrf-session-after-login'
      state.csrfToken = 'playwright-rotated-csrf-token'
      await setCookie('fixflow_token', 'e2e-session')
      await setCookie('fixflow_csrf_session', state.csrfSession)
      await setCookie('fixflow_csrf', state.csrfToken)
      return json({ user: state.user, csrfToken: state.csrfToken })
    }
    if (path === '/auth/logout' && method === 'POST') {
      await setCookie('fixflow_token', '')
      return json({ message: 'Signed out.' })
    }
    if (!cookieHeader.includes('fixflow_token=e2e-session')) {
      return json({ error: { code: 'UNAUTHENTICATED', message: 'Not signed in.' } }, 401)
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && (
      headers['x-csrf-token'] !== state.csrfToken ||
      !cookieHeader.includes(`fixflow_csrf=${state.csrfToken}`) ||
      !cookieHeader.includes(`fixflow_csrf_session=${state.csrfSession}`)
    )) {
      return json({ error: { code: 'CSRF_INVALID', message: 'CSRF validation failed.' } }, 403)
    }
    if (path === '/issues/summary' && method === 'GET') {
      return json({ counts: { open: 1, inProgress: 0, resolved: 0, closed: 0 }, recentIssues: [issue] })
    }
    if (path === '/analytics/summary' && method === 'GET') {
      return json({ counts })
    }
    if (path === '/notifications' && method === 'GET') {
      const unreadCount = state.notifications.filter((item) => !item.readAt).length
      return json({
        notifications: state.notifications,
        unreadCount,
        total: state.notifications.length,
        totalPages: 1,
        page: 1,
      })
    }
    if (path === '/notifications/read-all' && method === 'PATCH') {
      const updated = state.notifications.filter((item) => !item.readAt).length
      state.notifications = state.notifications.map((item) => ({ ...item, readAt: new Date().toISOString() }))
      return json({ updated })
    }
    if (path === '/notifications/notification-1/read' && method === 'PATCH') {
      const notification = state.notifications[0]
      notification.readAt = new Date().toISOString()
      return json({ notification })
    }
    if (path === `/search` && method === 'GET') {
      return json({
        issues: [issue],
        users: [{ id: 'user-tech-1', name: 'Taylor Technician', role: 'Technician' }],
      })
    }
    if (path === '/team' && method === 'GET') {
      return json({
        team: [
          { id: userId, name: state.user.name, role: 'Reporter', assignedIssues: 1, completedIssues: 0 },
          { id: 'user-tech-1', name: 'Taylor Technician', role: 'Technician', assignedIssues: 2, completedIssues: 4 },
        ],
      })
    }
    if (path === '/users/me/profile' && method === 'PATCH') {
      const body = request.postDataJSON()
      state.user = { ...state.user, name: body.name.trim() }
      return json({ user: state.user })
    }
    if (path === '/users/me/notification-preferences' && method === 'PATCH') {
      state.user = { ...state.user, notificationPreferences: request.postDataJSON() }
      return json({ user: state.user })
    }
    if (path === `/issues/${issueId}` && method === 'GET') {
      return json({ issue })
    }
    if (path === `/issues/${issueId}/comments` && method === 'GET') {
      return json({ comments: [] })
    }
    if (path === `/issues/${issueId}/activity` && method === 'GET') {
      return json({ activities: [] })
    }

    return json({ error: { code: 'NOT_FOUND', message: `Unhandled test API request: ${method} ${path}` } }, 404)
  })

  return state
}

async function signIn(page) {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('avery@example.test')
  await page.getByLabel('Password').fill('test-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Avery' })).toBeVisible()
}

test('sidebar navigation, global search, and notification actions work in the browser', async ({ page }) => {
  const state = await installApi(page)
  await signIn(page)

  await page.getByRole('link', { name: 'Team' }).click()
  await expect(page).toHaveURL(/\/team$/)
  await expect(page.getByRole('heading', { name: 'Team', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Taylor Technician' })).toBeVisible()

  await page.getByRole('link', { name: '← Back to dashboard' }).click()
  const search = page.getByRole('combobox', { name: 'Search issues and team members' })
  await search.fill('Leaking pump')
  await page.getByRole('option', { name: /Leaking pump in north wing/ }).click()
  await expect(page).toHaveURL(new RegExp(`/issues/${issueId}$`))
  await expect(page.getByRole('heading', { name: 'Leaking pump in north wing' })).toBeVisible()

  await page.getByRole('link', { name: '← Back to issues' }).click()
  await expect(page).toHaveURL(/\/issues$/)
  await page.goto('/')
  const notificationButton = page.getByRole('button', { name: 'Notifications, 1 unread' })
  await notificationButton.click()
  const markAllRequestPromise = page.waitForRequest('**/notifications/read-all')
  await page.getByRole('button', { name: 'Mark all read' }).click()
  const markAllRequest = await markAllRequestPromise
  expect(markAllRequest.headers()['x-csrf-token']).toBe('playwright-rotated-csrf-token')
  expect(markAllRequest.headers().cookie).toContain('fixflow_csrf_session=csrf-session-after-login')
  await expect(page.getByText('0 unread')).toBeVisible()
  const loginRequest = state.requests.find((request) => request.path === '/auth/login')
  expect(loginRequest?.headers['x-csrf-token']).toBe(csrfToken)
  expect(loginRequest?.headers.cookie).toContain('fixflow_csrf_session=csrf-session-before-login')
  expect(markAllRequest.headers().cookie).toContain('fixflow_token=e2e-session')
})

test('settings save profile and notification preferences using CSRF-protected requests', async ({ page }) => {
  const state = await installApi(page)
  await signIn(page)

  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  await page.getByLabel('Name', { exact: true }).fill('Avery Updated')
  await page.getByRole('button', { name: 'Save name' }).click()
  await expect(page.getByRole('status')).toContainText('Your profile name was updated.')

  await page.getByLabel('New comment notifications').uncheck()
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await expect(page.getByRole('status')).toContainText('Your notification preferences were saved.')
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Avery Updated')

  const profileRequest = state.requests.find((request) => request.path === '/users/me/profile')
  const preferencesRequest = state.requests.find((request) => request.path === '/users/me/notification-preferences')
  expect(profileRequest?.headers['x-csrf-token']).toBe('playwright-rotated-csrf-token')
  expect(profileRequest?.headers.cookie).toContain('fixflow_token=e2e-session')
  expect(JSON.parse(profileRequest.postData).name).toBe('Avery Updated')
  expect(preferencesRequest?.headers['x-csrf-token']).toBe('playwright-rotated-csrf-token')
  expect(JSON.parse(preferencesRequest.postData).comments).toBe(false)
})

test('opening a notification marks it read and opens its issue', async ({ page }) => {
  const state = await installApi(page)
  await signIn(page)

  await page.getByRole('button', { name: 'Notifications, 1 unread' }).click()
  await page.getByRole('button', { name: /Leaking pump in north wing/ }).click()
  await expect(page).toHaveURL(new RegExp(`/issues/${issueId}$`))
  await expect(page.getByRole('heading', { name: 'Leaking pump in north wing' })).toBeVisible()

  const readRequest = state.requests.find((request) => request.path === '/notifications/notification-1/read')
  expect(readRequest?.method).toBe('PATCH')
  expect(readRequest?.headers['x-csrf-token']).toBe('playwright-rotated-csrf-token')
  expect(readRequest?.headers.cookie).toContain('fixflow_token=e2e-session')
})

test('mobile navigation opens and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await installApi(page)
  await signIn(page)

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' })
  await menuButton.click()
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
})
