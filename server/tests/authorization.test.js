const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const {
  FakeIssue,
  FakeUser,
  createAuthTestServer,
} = require('./helpers/createAuthTestServer')

async function createRoleUser(role) {
  const password = 'secure-password-123'
  const user = await FakeUser.create({
    name: `${role} user`,
    email: `${role.toLowerCase()}@example.com`,
    password: await bcrypt.hash(password, 12),
    role,
  })

  return { user, password }
}

async function login(api, email, password) {
  const csrfToken = await api.getCsrfToken()
  const response = await api.request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    csrfToken,
  })

  return { body: await response.json(), response }
}

test('Admin can list users and manage user roles without exposing hashes', async () => {
  const api = await createAuthTestServer()

  try {
    const { user, password } = await createRoleUser('Admin')
    const session = await login(api, user.email, password)
    const listResponse = await api.request('/api/users')
    const listBody = await listResponse.json()

    assert.equal(listResponse.status, 200)
    assert.equal(listBody.users.length, 1)
    assert.equal(listBody.users[0].role, 'Admin')
    assert.equal('password' in listBody.users[0], false)

    const createResponse = await api.request('/api/users', {
      method: 'POST',
      csrfToken: session.body.csrfToken,
      body: {
        name: 'Jordan Technician',
        email: 'jordan@example.com',
        password: 'secure-password-123',
        role: 'Technician',
      },
    })
    const created = await createResponse.json()

    assert.equal(createResponse.status, 201)
    assert.equal(created.user.role, 'Technician')
    assert.equal('password' in created.user, false)

    const updateResponse = await api.request(`/api/users/${created.user.id}/role`, {
      method: 'PATCH',
      csrfToken: session.body.csrfToken,
      body: { role: 'Reporter' },
    })
    const updated = await updateResponse.json()

    assert.equal(updateResponse.status, 200)
    assert.equal(updated.user.role, 'Reporter')
  } finally {
    await api.close()
  }
})

test('Reporter and Technician cannot access Admin-only user management', async () => {
  for (const role of ['Reporter', 'Technician']) {
    const api = await createAuthTestServer()

    try {
      const { user, password } = await createRoleUser(role)
      await login(api, user.email, password)

      const response = await api.request('/api/users')
      const body = await response.json()

      assert.equal(response.status, 403)
      assert.equal(body.error.code, 'FORBIDDEN')
    } finally {
      await api.close()
    }
  }
})

test('Team directory exposes only public user fields and scopes workload counts by issue visibility', async () => {
  const api = await createAuthTestServer()

  try {
    const makeUser = async (name, email, role) => FakeUser.create({
      name,
      email,
      password: await bcrypt.hash('secure-password-123', 12),
      role,
    })
    const admin = await makeUser('Team Admin', 'team-admin@example.com', 'Admin')
    const reporter = await makeUser('Team Reporter', 'team-reporter@example.com', 'Reporter')
    const otherReporter = await makeUser('Other Reporter', 'team-other-reporter@example.com', 'Reporter')
    const technician = await makeUser('Team Technician', 'team-tech@example.com', 'Technician')
    const otherTechnician = await makeUser('Other Technician', 'team-other-tech@example.com', 'Technician')
    const addIssue = (id, owner, assignee, status) => {
      FakeIssue.records.set(id, new FakeIssue({
        _id: id,
        title: `Issue ${id}`,
        description: 'Team workload visibility test.',
        category: 'Other',
        priority: 'Low',
        status,
        reporter: owner.id,
        assignedTechnician: assignee.id,
      }))
    }

    addIssue('000000000000000000000001', reporter, technician, 'Resolved')
    addIssue('000000000000000000000002', otherReporter, otherTechnician, 'Open')

    for (const [user, expectedCounts] of [
      [admin, [[technician.id, 1, 1], [otherTechnician.id, 1, 0]]],
      [reporter, [[technician.id, 1, 1], [otherTechnician.id, 0, 0]]],
      [technician, [[technician.id, 1, 1], [otherTechnician.id, 0, 0]]],
    ]) {
      const session = await login(api, user.email, 'secure-password-123')
      assert.equal(session.response.status, 200)
      const response = await api.request('/api/team')
      const body = await response.json()

      assert.equal(response.status, 200)
      assert.equal(body.team.length, 5)
      for (const [id, assignedIssues, completedIssues] of expectedCounts) {
        const member = body.team.find((entry) => entry.id === id)
        assert.equal(member.assignedIssues, assignedIssues)
        assert.equal(member.completedIssues, completedIssues)
      }
      assert.ok(body.team.every((entry) =>
        !Object.hasOwn(entry, 'email') && !Object.hasOwn(entry, 'password'),
      ))
    }

    const unauthenticated = await createAuthTestServer()
    try {
      const response = await unauthenticated.request('/api/team')
      assert.equal(response.status, 401)
    } finally {
      await unauthenticated.close()
    }
  } finally {
    await api.close()
  }
})

test('users can update only their own name and validated notification preferences', async () => {
  const api = await createAuthTestServer()

  try {
    const { user, password } = await createRoleUser('Reporter')
    const session = await login(api, user.email, password)

    const profileResponse = await api.request('/api/users/me/profile', {
      method: 'PATCH',
      csrfToken: session.body.csrfToken,
      body: { name: 'Updated Reporter Name' },
    })
    const profileBody = await profileResponse.json()
    assert.equal(profileResponse.status, 200)
    assert.equal(profileBody.user.name, 'Updated Reporter Name')
    assert.equal(profileBody.user.email, user.email)
    assert.equal(profileBody.user.role, 'Reporter')

    const preferenceResponse = await api.request('/api/users/me/notification-preferences', {
      method: 'PATCH',
      csrfToken: session.body.csrfToken,
      body: { assignments: false, statusChanges: true, comments: false },
    })
    const preferenceBody = await preferenceResponse.json()
    assert.equal(preferenceResponse.status, 200)
    assert.deepEqual(preferenceBody.user.notificationPreferences, {
      assignments: false,
      statusChanges: true,
      comments: false,
    })

    const invalidEmailUpdate = await api.request('/api/users/me/profile', {
      method: 'PATCH',
      csrfToken: session.body.csrfToken,
      body: { name: 'Updated Reporter Name', email: 'new@example.com' },
    })
    assert.equal(invalidEmailUpdate.status, 400)

    const invalidPreferences = await api.request('/api/users/me/notification-preferences', {
      method: 'PATCH',
      csrfToken: session.body.csrfToken,
      body: { assignments: 'false', statusChanges: true, comments: false },
    })
    assert.equal(invalidPreferences.status, 400)

    const missingCsrf = await api.request('/api/users/me/profile', {
      method: 'PATCH',
      body: { name: 'Another Name' },
    })
    assert.equal(missingCsrf.status, 403)
  } finally {
    await api.close()
  }
})

test('the last Admin cannot demote themselves', async () => {
  const api = await createAuthTestServer()

  try {
    const { user, password } = await createRoleUser('Admin')
    const session = await login(api, user.email, password)
    const response = await api.request(`/api/users/${user.id}/role`, {
      method: 'PATCH',
      csrfToken: session.body.csrfToken,
      body: { role: 'Reporter' },
    })
    const body = await response.json()

    assert.equal(response.status, 409)
    assert.equal(body.error.code, 'LAST_ADMIN')
  } finally {
    await api.close()
  }
})

test('concurrent Admin demotions cannot remove the final Admin', async () => {
  const api = await createAuthTestServer()

  try {
    const password = 'secure-password-123'
    const firstAdmin = await FakeUser.create({
      name: 'First Admin',
      email: 'first-admin@example.com',
      password: await bcrypt.hash(password, 12),
      role: 'Admin',
    })
    const secondAdmin = await FakeUser.create({
      name: 'Second Admin',
      email: 'second-admin@example.com',
      password: await bcrypt.hash(password, 12),
      role: 'Admin',
    })
    const firstSession = await login(api, firstAdmin.email, password)
    const secondSession = await login(api, secondAdmin.email, password)
    const sessionCookies = [firstSession, secondSession].map(({ response }) =>
      response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';', 1)[0])
        .join('; '),
    )
    FakeUser.waitForConcurrentSessions(2)

    const responses = await Promise.all(
      [
        {
          actor: firstSession,
          cookie: sessionCookies[0],
          target: secondAdmin,
        },
        {
          actor: secondSession,
          cookie: sessionCookies[1],
          target: firstAdmin,
        },
      ].map(({ actor, cookie, target }) =>
        api.request(`/api/users/${target.id}/role`, {
          cookie,
          method: 'PATCH',
          csrfToken: actor.body.csrfToken,
          body: { role: 'Reporter' },
        }),
      ),
    )
    const responseBodies = await Promise.all(responses.map((response) => response.json()))
    const adminCount = await FakeUser.countDocuments({ role: 'Admin' })

    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409],
    )
    assert.equal(responseBodies.find((body) => body.error)?.error.code, 'LAST_ADMIN')
    assert.equal(adminCount, 1)
  } finally {
    await api.close()
  }
})
