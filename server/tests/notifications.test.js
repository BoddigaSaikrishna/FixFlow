const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const {
  FakeNotification,
  FakeUser,
  createAuthTestServer,
} = require('./helpers/createAuthTestServer')

const PASSWORD = 'notification-test-password'

async function createUser(role, email) {
  return FakeUser.create({
    name: `${role} ${email.split('@')[0]}`,
    email,
    password: await bcrypt.hash(PASSWORD, 12),
    role,
  })
}

async function signIn(api, user) {
  const csrfToken = await api.getCsrfToken()
  const response = await api.request('/api/auth/login', {
    method: 'POST',
    csrfToken,
    body: { email: user.email, password: PASSWORD },
  })
  const body = await response.json()
  assert.equal(response.status, 200)
  return body
}

test('issue assignment, status, and comment events create private notifications with read controls', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'notify-reporter@example.com')
    const technician = await createUser('Technician', 'notify-tech@example.com')
    const admin = await createUser('Admin', 'notify-admin@example.com')
    const reporterSession = await signIn(api, reporter)

    const createResponse = await api.request('/api/issues', {
      method: 'POST',
      csrfToken: reporterSession.csrfToken,
      body: {
        title: 'Notification workflow issue',
        description: 'Verify persisted notifications for issue events.',
        category: 'Plumbing',
        priority: 'High',
      },
    })
    const created = await createResponse.json()
    assert.equal(createResponse.status, 201)

    const adminSession = await signIn(api, admin)
    const updateResponse = await api.request(`/api/issues/${created.issue.id}`, {
      method: 'PATCH',
      csrfToken: adminSession.csrfToken,
      body: {
        assignedTechnician: technician.id,
        status: 'In Progress',
      },
    })
    assert.equal(updateResponse.status, 200)

    const adminNotifications = await api.request('/api/notifications')
    assert.equal((await adminNotifications.json()).unreadCount, 0)

    const technicianSession = await signIn(api, technician)
    const technicianListResponse = await api.request('/api/notifications')
    const technicianList = await technicianListResponse.json()
    assert.equal(technicianList.unreadCount, 2)
    assert.deepEqual(technicianList.notifications.map((item) => item.type).sort(), [
      'assignment',
      'status_change',
    ])
    assert.ok(technicianList.notifications.every((item) =>
      item.issueTitle === 'Notification workflow issue' &&
      item.issueId === created.issue.id &&
      !Object.hasOwn(item, 'email') &&
      !Object.hasOwn(item, 'actor'),
    ))

    await signIn(api, reporter)
    const reporterListResponse = await api.request('/api/notifications')
    const reporterList = await reporterListResponse.json()
    assert.equal(reporterList.unreadCount, 1)
    assert.equal(reporterList.notifications[0].type, 'status_change')

    const refreshedTechnicianSession = await signIn(api, technician)
    const unauthorizedRead = await api.request(
      `/api/notifications/${reporterList.notifications[0].id}/read`,
      { method: 'PATCH', csrfToken: refreshedTechnicianSession.csrfToken },
    )
    assert.equal(unauthorizedRead.status, 404)

    const commentResponse = await api.request(`/api/issues/${created.issue.id}/comments`, {
      method: 'POST',
      csrfToken: refreshedTechnicianSession.csrfToken,
      body: { text: 'Comment notification recipient check.' },
    })
    assert.equal(commentResponse.status, 201)

    const refreshedReporterSession = await signIn(api, reporter)
    const newReporterListResponse = await api.request('/api/notifications')
    const newReporterList = await newReporterListResponse.json()
    assert.equal(newReporterList.unreadCount, 2)
    const commentNotification = newReporterList.notifications.find((item) => item.type === 'comment')
    assert.ok(commentNotification)

    const readOne = await api.request(`/api/notifications/${commentNotification.id}/read`, {
      method: 'PATCH',
      csrfToken: refreshedReporterSession.csrfToken,
    })
    assert.equal(readOne.status, 200)
    assert.ok((await readOne.json()).notification.readAt)

    const markAll = await api.request('/api/notifications/read-all', {
      method: 'PATCH',
      csrfToken: refreshedReporterSession.csrfToken,
    })
    assert.deepEqual(await markAll.json(), { updated: 1 })
    const finalList = await api.request('/api/notifications')
    assert.equal((await finalList.json()).unreadCount, 0)
  } finally {
    await api.close()
  }
})

test('notification preferences suppress their matching event type', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'notify-pref-reporter@example.com')
    const technician = await createUser('Technician', 'notify-pref-tech@example.com')
    technician.notificationPreferences.assignments = false
    const admin = await createUser('Admin', 'notify-pref-admin@example.com')
    const reporterSession = await signIn(api, reporter)
    const createdResponse = await api.request('/api/issues', {
      method: 'POST',
      csrfToken: reporterSession.csrfToken,
      body: {
        title: 'Preference issue',
        description: 'Verify notification preferences are honored.',
        category: 'Electrical',
        priority: 'Low',
      },
    })

    const { issue } = await createdResponse.json()
    const adminSession = await signIn(api, admin)
    const assignmentResponse = await api.request(`/api/issues/${issue.id}`, {
      method: 'PATCH',
      csrfToken: adminSession.csrfToken,
      body: { assignedTechnician: technician.id },
    })
    assert.equal(assignmentResponse.status, 200)

    await signIn(api, technician)
    const response = await api.request('/api/notifications')
    assert.equal((await response.json()).unreadCount, 0)
  } finally {
    await api.close()
  }
})

test('notification pagination and mark-all work are bounded and access-scoped', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'notify-page-reporter@example.com')
    const otherReporter = await createUser('Reporter', 'notify-page-other@example.com')
    const admin = await createUser('Admin', 'notify-page-admin@example.com')
    const reporterSession = await signIn(api, reporter)
    const ownResponse = await api.request('/api/issues', {
      method: 'POST',
      csrfToken: reporterSession.csrfToken,
      body: {
        title: 'Visible notification issue',
        description: 'Visible issue used to exercise database pagination.',
        category: 'Plumbing',
        priority: 'Low',
      },
    })
    const ownIssue = (await ownResponse.json()).issue
    const otherSession = await signIn(api, otherReporter)
    const hiddenResponse = await api.request('/api/issues', {
      method: 'POST',
      csrfToken: otherSession.csrfToken,
      body: {
        title: 'Hidden notification issue',
        description: 'Another reporter issue must not affect unread counts.',
        category: 'Electrical',
        priority: 'Low',
      },
    })
    const hiddenIssue = (await hiddenResponse.json()).issue

    for (let index = 0; index < 24; index += 1) {
      await FakeNotification.create({
        recipient: reporter.id,
        issue: ownIssue.id,
        actor: admin.id,
        type: 'comment',
        readAt: null,
      })
    }
    await FakeNotification.create({
      recipient: reporter.id,
      issue: hiddenIssue.id,
      actor: admin.id,
      type: 'comment',
      readAt: null,
    })

    await signIn(api, reporter)
    const firstPageResponse = await api.request('/api/notifications?page=1&limit=10')
    const firstPage = await firstPageResponse.json()
    assert.equal(firstPage.notifications.length, 10)
    assert.equal(firstPage.total, 24)
    assert.equal(firstPage.totalPages, 3)
    assert.equal(firstPage.unreadCount, 24)

    const lastPageResponse = await api.request('/api/notifications?page=3&limit=10')
    assert.equal((await lastPageResponse.json()).notifications.length, 4)

    const refreshedReporterSession = await signIn(api, reporter)
    const markAllResponse = await api.request('/api/notifications/read-all', {
      method: 'PATCH',
      csrfToken: refreshedReporterSession.csrfToken,
    })
    assert.deepEqual(await markAllResponse.json(), { updated: 24 })
    const finalResponse = await api.request('/api/notifications?page=1&limit=10')
    assert.equal((await finalResponse.json()).unreadCount, 0)
  } finally {
    await api.close()
  }
})
