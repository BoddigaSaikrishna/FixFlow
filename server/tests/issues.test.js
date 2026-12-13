const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const {
  FakeIssue,
  FakeActivity,
  FakeComment,
  FakeUser,
  createAuthTestServer,
} = require('./helpers/createAuthTestServer')

const PASSWORD = 'secure-password-123'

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

  return {
    body,
    cookie: response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(';', 1)[0])
      .join('; '),
  }
}

function issueRequest(api, session, path, { method = 'GET', body } = {}) {
  return api.request(path, {
    method,
    body,
    cookie: session.cookie,
    csrfToken: method === 'GET' ? undefined : session.body.csrfToken,
  })
}

function issueDetails(overrides = {}) {
  return {
    title: 'Water leak in break room',
    description: 'Water is leaking from the sink below the cabinet.',
    category: 'Plumbing',
    priority: 'High',
    ...overrides,
  }
}

test('Admin can create, read, update, assign, and delete issues', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'admin-issues@example.com')
    const technician = await createUser('Technician', 'tech-issues@example.com')
    const reporter = await createUser('Reporter', 'reporter-issues@example.com')
    const session = await signIn(api, admin)
    const createdResponse = await issueRequest(api, session, '/api/issues', {
      method: 'POST',
      body: issueDetails({ assignedTechnician: technician.id }),
    })
    const createdBody = await createdResponse.json()
    const issueId = createdBody.issue.id

    assert.equal(createdResponse.status, 201)
    assert.equal(createdBody.issue.reporter.id, admin.id)
    assert.equal(createdBody.issue.assignedTechnician.id, technician.id)
    assert.equal(createdBody.issue.status, 'Open')
    assert.equal('password' in createdBody.issue.reporter, false)
    assert.equal('email' in createdBody.issue.reporter, false)
    assert.equal('email' in createdBody.issue.assignedTechnician, false)
    assert.equal(
      [...FakeActivity.records.values()][0].action,
      'issue_created',
    )

    const detailResponse = await issueRequest(
      api,
      session,
      `/api/issues/${issueId}`,
    )
    const detailBody = await detailResponse.json()
    assert.equal(detailResponse.status, 200)
    assert.equal(detailBody.issue.title, 'Water leak in break room')
    assert.equal(detailBody.issue.assignedTechnician.id, technician.id)
    assert.equal('email' in detailBody.issue.reporter, false)
    assert.equal('email' in detailBody.issue.assignedTechnician, false)

    const updateResponse = await issueRequest(
      api,
      session,
      `/api/issues/${issueId}`,
      {
        method: 'PATCH',
        body: {
          status: 'Resolved',
          priority: 'Critical',
          assignedTechnician: null,
        },
      },
    )
    const updateBody = await updateResponse.json()
    assert.equal(updateResponse.status, 200)
    assert.equal(updateBody.issue.status, 'Resolved')
    assert.equal(updateBody.issue.priority, 'Critical')
    assert.ok(updateBody.issue.resolvedAt)
    assert.deepEqual(
      [...FakeActivity.records.values()].map((activity) => activity.action),
      [
        'issue_created',
        'issue_status_changed',
        'issue_priority_changed',
        'issue_unassigned',
      ],
    )

    const invalidAssignment = await issueRequest(
      api,
      session,
      `/api/issues/${issueId}`,
      {
        method: 'PATCH',
        body: { assignedTechnician: reporter.id },
      },
    )
    assert.equal(invalidAssignment.status, 400)
    assert.equal((await invalidAssignment.json()).error.code, 'INVALID_ASSIGNEE')

    const deleteResponse = await issueRequest(
      api,
      session,
      `/api/issues/${issueId}`,
      { method: 'DELETE' },
    )
    assert.equal(deleteResponse.status, 200)
    assert.equal(FakeIssue.records.has(issueId), false)
  } finally {
    await api.close()
  }
})

test('issue due dates and tags validate, persist, filter, and remain role-protected', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'metadata-reporter@example.com')
    const technician = await createUser('Technician', 'metadata-tech@example.com')
    const reporterSession = await signIn(api, reporter)
    const day = new Date()
    const dateString = (offset) => {
      const date = new Date(Date.UTC(
        day.getUTCFullYear(),
        day.getUTCMonth(),
        day.getUTCDate() + offset,
      ))
      return date.toISOString().slice(0, 10)
    }

    const overdueResponse = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Overdue tagged issue',
        dueDate: dateString(-1),
        tags: ['water', 'urgent'],
      }),
    })
    const overdueIssue = (await overdueResponse.json()).issue
    assert.equal(overdueResponse.status, 201)
    assert.equal(overdueIssue.dueDate.slice(0, 10), dateString(-1))
    assert.deepEqual(overdueIssue.tags, ['water', 'urgent'])

    const todayResponse = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Issue due today',
        dueDate: dateString(0),
        tags: [],
      }),
    })
    assert.equal(todayResponse.status, 201)

    const upcomingResponse = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Upcoming maintenance issue',
        dueDate: dateString(1),
      }),
    })
    assert.equal(upcomingResponse.status, 201)

    const overdueList = await issueRequest(api, reporterSession, '/api/issues?dueDate=overdue')
    assert.deepEqual((await overdueList.json()).issues.map((issue) => issue.title), [
      'Overdue tagged issue',
    ])
    const todayList = await issueRequest(api, reporterSession, '/api/issues?dueDate=today')
    assert.deepEqual((await todayList.json()).issues.map((issue) => issue.title), [
      'Issue due today',
    ])
    const upcomingList = await issueRequest(api, reporterSession, '/api/issues?dueDate=upcoming')
    assert.deepEqual((await upcomingList.json()).issues.map((issue) => issue.title), [
      'Upcoming maintenance issue',
    ])

    const updateResponse = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${overdueIssue.id}`,
      {
        method: 'PATCH',
        body: { dueDate: dateString(2), tags: ['water', 'resolved-check'] },
      },
    )
    const updatedIssue = (await updateResponse.json()).issue
    assert.equal(updateResponse.status, 200)
    assert.equal(updatedIssue.dueDate.slice(0, 10), dateString(2))
    assert.deepEqual(updatedIssue.tags, ['water', 'resolved-check'])
    assert.ok([...FakeActivity.records.values()].some((activity) =>
      activity.action === 'issue_due_date_changed',
    ))
    assert.ok([...FakeActivity.records.values()].some((activity) =>
      activity.action === 'issue_tags_changed',
    ))

    const invalidDate = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({ dueDate: '2025-02-30' }),
    })
    assert.equal(invalidDate.status, 400)
    assert.equal((await invalidDate.json()).error.code, 'INVALID_DUE_DATE')

    const duplicateTags = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({ tags: ['Safety', ' safety '] }),
    })
    assert.equal(duplicateTags.status, 400)
    assert.equal((await duplicateTags.json()).error.code, 'INVALID_TAGS')

    const admin = await createUser('Admin', 'metadata-admin@example.com')
    const adminSession = await signIn(api, admin)
    const assigned = await issueRequest(api, adminSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({ assignedTechnician: technician.id }),
    })
    const assignedIssue = (await assigned.json()).issue
    const technicianSession = await signIn(api, technician)
    const forbiddenMetadataChange = await issueRequest(
      api,
      technicianSession,
      `/api/issues/${assignedIssue.id}`,
      { method: 'PATCH', body: { tags: ['unauthorized'] } },
    )
    assert.equal(forbiddenMetadataChange.status, 400)
    assert.equal((await forbiddenMetadataChange.json()).error.code, 'INVALID_ISSUE_FIELD')
  } finally {
    await api.close()
  }
})

test('comments are issue-scoped, author-controlled, moderated by Admin, and activity is chronological', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'comments-owner@example.com')
    const otherReporter = await createUser('Reporter', 'comments-other@example.com')
    const admin = await createUser('Admin', 'comments-admin@example.com')
    const technician = await createUser('Technician', 'comments-tech@example.com')
    const reporterSession = await signIn(api, reporter)
    const otherSession = await signIn(api, otherReporter)
    const adminSession = await signIn(api, admin)
    const technicianSession = await signIn(api, technician)

    const issueResponse = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails(),
    })
    const issue = (await issueResponse.json()).issue
    const commentsPath = `/api/issues/${issue.id}/comments`

    const blankComment = await issueRequest(api, reporterSession, commentsPath, {
      method: 'POST',
      body: { text: '   ' },
    })
    assert.equal(blankComment.status, 400)

    const oversizedComment = await issueRequest(api, reporterSession, commentsPath, {
      method: 'POST',
      body: { text: 'x'.repeat(2001) },
    })
    assert.equal(oversizedComment.status, 400)

    const forgedAuthor = await issueRequest(api, reporterSession, commentsPath, {
      method: 'POST',
      body: { text: 'hello there', author: otherReporter.id },
    })
    assert.equal(forgedAuthor.status, 400)

    const createdResponse = await issueRequest(api, reporterSession, commentsPath, {
      method: 'POST',
      body: { text: '  The leak is near the sink.  ' },
    })
    const created = (await createdResponse.json()).comment
    assert.equal(createdResponse.status, 201)
    assert.equal(created.text, 'The leak is near the sink.')
    assert.equal(created.author.id, reporter.id)
    assert.equal('email' in created.author, false)

    assert.equal(
      (await issueRequest(api, otherSession, commentsPath)).status,
      404,
    )
    assert.equal(
      (await issueRequest(api, otherSession, commentsPath, {
        method: 'POST',
        body: { text: 'I should not see or comment here.' },
      })).status,
      404,
    )

    const commentPath = `/api/comments/${created.id}`
    assert.equal(
      (await issueRequest(api, otherSession, commentPath, {
        method: 'PATCH',
        body: { text: 'Unauthorized edit.' },
      })).status,
      404,
    )
    assert.equal(
      (await issueRequest(api, otherSession, commentPath, {
        method: 'DELETE',
      })).status,
      404,
    )

    const editedResponse = await issueRequest(api, reporterSession, commentPath, {
      method: 'PATCH',
      body: { text: 'Updated: maintenance has been notified.' },
    })
    assert.equal(editedResponse.status, 200)

    const eventsResponse = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issue.id}/activity`,
    )
    const eventsBody = await eventsResponse.json()
    assert.equal(eventsResponse.status, 200)
    assert.deepEqual(
      eventsBody.activities.map((activity) => activity.action),
      ['issue_created', 'comment_created', 'comment_edited'],
    )
    assert.equal(eventsBody.activities[0].actor.name, reporter.name)
    assert.equal('email' in eventsBody.activities[0].actor, false)

    assert.equal(
      (await issueRequest(api, otherSession, `/api/issues/${issue.id}/activity`)).status,
      404,
    )
    assert.equal(
      (await issueRequest(api, reporterSession, `/api/issues/${issue.id}/activity?limit=101`)).status,
      400,
    )

    const adminDelete = await issueRequest(api, adminSession, commentPath, {
      method: 'DELETE',
    })
    assert.equal(adminDelete.status, 200)
    assert.equal(FakeComment.records.size, 0)
    const finalEvents = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issue.id}/activity`,
    )
    assert.deepEqual(
      (await finalEvents.json()).activities.map((activity) => activity.action),
      ['issue_created', 'comment_created', 'comment_edited', 'comment_deleted'],
    )

    const forbiddenActivityWrite = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issue.id}/activity`,
      { method: 'POST', body: { action: 'issue_created' } },
    )
    assert.equal(forbiddenActivityWrite.status, 404)

    const assignedIssueResponse = await issueRequest(api, adminSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Technician-accessible issue',
        assignedTechnician: technician.id,
      }),
    })
    const assignedIssue = (await assignedIssueResponse.json()).issue
    const technicianComment = await issueRequest(
      api,
      technicianSession,
      `/api/issues/${assignedIssue.id}/comments`,
      { method: 'POST', body: { text: 'I am working on this issue.' } },
    )
    assert.equal(technicianComment.status, 201)
  } finally {
    await api.close()
  }
})

test('Reporter access is owner-scoped and edits/deletes are limited to Open issues', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'owner@example.com')
    const otherReporter = await createUser('Reporter', 'other@example.com')
    const admin = await createUser('Admin', 'issue-admin@example.com')
    const reporterSession = await signIn(api, reporter)
    const otherSession = await signIn(api, otherReporter)
    const adminSession = await signIn(api, admin)

    const createResponse = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails(),
    })
    const created = await createResponse.json()
    const issueId = created.issue.id

    assert.equal(createResponse.status, 201)
    assert.equal(created.issue.reporter.id, reporter.id)
    assert.equal(created.issue.assignedTechnician, null)
    assert.equal(created.issue.status, 'Open')

    const ownList = await issueRequest(api, reporterSession, '/api/issues')
    const ownListBody = await ownList.json()
    assert.equal(ownListBody.total, 1)

    const otherList = await issueRequest(api, otherSession, '/api/issues')
    const otherListBody = await otherList.json()
    assert.equal(otherListBody.total, 0)
    assert.equal(
      (await issueRequest(api, otherSession, `/api/issues/${issueId}`)).status,
      404,
    )
    assert.equal(
      (
        await issueRequest(api, otherSession, `/api/issues/${issueId}`, {
          method: 'PATCH',
          body: { title: 'Tampered issue title' },
        })
      ).status,
      404,
    )
    assert.equal(
      (
        await issueRequest(api, otherSession, `/api/issues/${issueId}`, {
          method: 'DELETE',
        })
      ).status,
      404,
    )

    const editResponse = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issueId}`,
      { method: 'PATCH', body: { title: 'Leaking sink under break room' } },
    )
    assert.equal(editResponse.status, 200)

    const forbiddenFields = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issueId}`,
      {
        method: 'PATCH',
        body: { status: 'Resolved' },
      },
    )
    assert.equal(forbiddenFields.status, 400)

    const closeResponse = await issueRequest(
      api,
      adminSession,
      `/api/issues/${issueId}`,
      { method: 'PATCH', body: { status: 'Resolved' } },
    )
    assert.equal(closeResponse.status, 200)

    const closedEdit = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issueId}`,
      { method: 'PATCH', body: { title: 'Cannot edit resolved issue' } },
    )
    const closedDelete = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${issueId}`,
      { method: 'DELETE' },
    )
    assert.equal(closedEdit.status, 409)
    assert.equal(closedDelete.status, 409)

    const openIssue = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({ title: 'Broken cabinet hinge' }),
    })
    const openIssueBody = await openIssue.json()
    const openDelete = await issueRequest(
      api,
      reporterSession,
      `/api/issues/${openIssueBody.issue.id}`,
      { method: 'DELETE' },
    )
    assert.equal(openDelete.status, 200)
  } finally {
    await api.close()
  }
})

test('Technicians see assigned issues only and follow sequential status transitions', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'tech-admin@example.com')
    const technician = await createUser('Technician', 'assigned-tech@example.com')
    const otherTechnician = await createUser('Technician', 'other-tech@example.com')
    const reporter = await createUser('Reporter', 'issue-reporter@example.com')
    const adminSession = await signIn(api, admin)
    const reporterSession = await signIn(api, reporter)
    const technicianSession = await signIn(api, technician)

    const ownIssueResponse = await issueRequest(
      api,
      adminSession,
      '/api/issues',
      {
        method: 'POST',
        body: issueDetails({
          title: 'Assigned repair request',
          assignedTechnician: technician.id,
        }),
      },
    )
    const ownIssue = (await ownIssueResponse.json()).issue
    const otherIssueResponse = await issueRequest(
      api,
      adminSession,
      '/api/issues',
      {
        method: 'POST',
        body: issueDetails({
          title: 'Other technician request',
          assignedTechnician: otherTechnician.id,
        }),
      },
    )
    const otherIssue = (await otherIssueResponse.json()).issue
    const unassignedResponse = await issueRequest(
      api,
      reporterSession,
      '/api/issues',
      { method: 'POST', body: issueDetails({ title: 'Unassigned request' }) },
    )
    const unassignedIssue = (await unassignedResponse.json()).issue

    const listResponse = await issueRequest(api, technicianSession, '/api/issues')
    const listBody = await listResponse.json()
    assert.equal(listBody.total, 1)
    assert.equal(listBody.issues[0].id, ownIssue.id)
    assert.equal(
      (await issueRequest(api, technicianSession, `/api/issues/${otherIssue.id}`))
        .status,
      404,
    )
    assert.equal(
      (
        await issueRequest(
          api,
          technicianSession,
          `/api/issues/${unassignedIssue.id}`,
        )
      ).status,
      404,
    )

    const invalidJump = await issueRequest(
      api,
      technicianSession,
      `/api/issues/${ownIssue.id}`,
      { method: 'PATCH', body: { status: 'Resolved' } },
    )
    assert.equal(invalidJump.status, 409)

    for (const status of ['In Progress', 'Resolved', 'Closed']) {
      const response = await issueRequest(
        api,
        technicianSession,
        `/api/issues/${ownIssue.id}`,
        { method: 'PATCH', body: { status } },
      )
      assert.equal(response.status, 200)
      assert.equal((await response.json()).issue.status, status)
    }

    const unauthorizedEdit = await issueRequest(
      api,
      technicianSession,
      `/api/issues/${ownIssue.id}`,
      { method: 'PATCH', body: { title: 'Technician cannot edit this field' } },
    )
    const deleteResponse = await issueRequest(
      api,
      technicianSession,
      `/api/issues/${ownIssue.id}`,
      { method: 'DELETE' },
    )
    assert.equal(unauthorizedEdit.status, 400)
    assert.equal(deleteResponse.status, 403)
  } finally {
    await api.close()
  }
})

test('issue search, filters, sorting, pagination, and summary respect visibility', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'query-admin@example.com')
    const reporter = await createUser('Reporter', 'query-reporter@example.com')
    const adminSession = await signIn(api, admin)
    const reporterSession = await signIn(api, reporter)

    for (const details of [
      issueDetails({
        title: 'Pump (line 3) is rattling',
        description: 'Pump vibration is getting louder every evening.',
        priority: 'High',
        category: 'Plumbing',
      }),
      issueDetails({
        title: 'Elevator light out',
        description: 'The service elevator light needs replacement.',
        priority: 'Critical',
        category: 'Electrical',
      }),
      issueDetails({
        title: 'Ceiling panel loose',
        description: 'A ceiling panel is loose in the west hallway.',
        priority: 'Low',
        category: 'Other',
      }),
    ]) {
      const response = await issueRequest(api, adminSession, '/api/issues', {
        method: 'POST',
        body: details,
      })
      assert.equal(response.status, 201)
    }

    const searchResponse = await issueRequest(
      api,
      adminSession,
      '/api/issues?search=%28line%203%29&priority=High&category=Plumbing',
    )
    const searchBody = await searchResponse.json()
    assert.equal(searchBody.total, 1)
    assert.match(searchBody.issues[0].title, /Pump \(line 3\)/)

    const sortedResponse = await issueRequest(
      api,
      adminSession,
      '/api/issues?sortBy=priority&sortOrder=desc&limit=2',
    )
    const sortedBody = await sortedResponse.json()
    assert.deepEqual(
      sortedBody.issues.map((issue) => issue.priority),
      ['Critical', 'High'],
    )
    assert.equal(sortedBody.totalPages, 2)

    const invalidFilter = await issueRequest(
      api,
      adminSession,
      '/api/issues?sortBy=__proto__',
    )
    assert.equal(invalidFilter.status, 400)

    const reporterCreate = await issueRequest(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({ title: 'Reporter own issue' }),
    })
    assert.equal(reporterCreate.status, 201)

    const reporterSummary = await issueRequest(
      api,
      reporterSession,
      '/api/issues/summary',
    )
    const summaryBody = await reporterSummary.json()
    assert.equal(summaryBody.counts.total, 1)
    assert.equal(summaryBody.counts.open, 1)
    assert.equal(summaryBody.recentIssues.length, 1)
    assert.equal(summaryBody.recentIssues[0].reporter.id, reporter.id)
  } finally {
    await api.close()
  }
})

test('invalid issue ids and create fields return validation errors', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'validation-admin@example.com')
    const session = await signIn(api, admin)
    const invalidId = await issueRequest(
      api,
      session,
      '/api/issues/not-an-object-id',
    )
    assert.equal(invalidId.status, 404)

    const invalidPriority = await issueRequest(api, session, '/api/issues', {
      method: 'POST',
      body: issueDetails({ priority: 'Urgent' }),
    })
    assert.equal(invalidPriority.status, 400)

    const forgedReporter = await issueRequest(api, session, '/api/issues', {
      method: 'POST',
      body: issueDetails({ reporter: 'another-user-id' }),
    })
    assert.equal(forgedReporter.status, 400)
  } finally {
    await api.close()
  }
})
