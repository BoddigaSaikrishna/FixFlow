const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const {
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
