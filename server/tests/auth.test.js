const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const {
  FakeUser,
  createAuthTestServer,
} = require('./helpers/createAuthTestServer')

const reporterDetails = {
  name: 'Taylor Reporter',
  email: 'taylor@example.com',
  password: 'secure-password-123',
}

test('registration creates a Reporter, sets an HttpOnly JWT cookie, and omits the password hash', async () => {
  const api = await createAuthTestServer()

  try {
    const csrfToken = await api.getCsrfToken()
    const response = await api.request('/api/auth/register', {
      method: 'POST',
      body: reporterDetails,
      csrfToken,
    })
    const body = await response.json()
    const authCookie = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith('fixflow_token='))

    assert.equal(response.status, 201)
    assert.equal(body.user.name, reporterDetails.name)
    assert.equal(body.user.email, reporterDetails.email)
    assert.equal(body.user.role, 'Reporter')
    assert.equal('password' in body.user, false)
    assert.equal('token' in body, false)
    assert.match(authCookie, /HttpOnly/i)
    assert.match(authCookie, /SameSite=Lax/i)
    assert.doesNotMatch(authCookie, /; Secure/i)

    const storedUser = [...FakeUser.records.values()][0]
    assert.notEqual(storedUser.password, reporterDetails.password)
    assert.equal(await bcrypt.compare(reporterDetails.password, storedUser.password), true)
  } finally {
    await api.close()
  }
})

test('public registration rejects a requested privileged role', async () => {
  const api = await createAuthTestServer()

  try {
    const csrfToken = await api.getCsrfToken()
    const response = await api.request('/api/auth/register', {
      method: 'POST',
      body: { ...reporterDetails, role: 'Admin' },
      csrfToken,
    })
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.equal(body.error.code, 'ROLE_NOT_ALLOWED')
    assert.equal(FakeUser.records.size, 0)
  } finally {
    await api.close()
  }
})

test('registration normalizes email and rejects duplicate addresses', async () => {
  const api = await createAuthTestServer()

  try {
    const csrfToken = await api.getCsrfToken()
    const first = await api.request('/api/auth/register', {
      method: 'POST',
      body: reporterDetails,
      csrfToken,
    })
    assert.equal(first.status, 201)

    const body = await first.json()
    const duplicate = await api.request('/api/auth/register', {
      method: 'POST',
      body: { ...reporterDetails, email: ' TAYLOR@EXAMPLE.COM ' },
      csrfToken: body.csrfToken,
    })
    const duplicateBody = await duplicate.json()

    assert.equal(duplicate.status, 409)
    assert.equal(duplicateBody.error.code, 'EMAIL_ALREADY_REGISTERED')
    assert.equal(FakeUser.records.size, 1)
  } finally {
    await api.close()
  }
})

test('login accepts valid credentials and keeps the JWT out of the response body', async () => {
  const api = await createAuthTestServer()
  const password = 'secure-password-123'

  try {
    await FakeUser.create({
      name: 'Taylor Reporter',
      email: 'taylor@example.com',
      password: await bcrypt.hash(password, 12),
      role: 'Reporter',
    })

    const csrfToken = await api.getCsrfToken()
    const response = await api.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'TAYLOR@example.com', password },
      csrfToken,
    })
    const body = await response.json()
    const authCookie = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith('fixflow_token='))

    assert.equal(response.status, 200)
    assert.equal(body.user.role, 'Reporter')
    assert.equal('password' in body.user, false)
    assert.equal('token' in body, false)
    assert.match(authCookie, /HttpOnly/i)
    assert.match(authCookie, /SameSite=Lax/i)
    assert.equal((await api.request('/api/auth/me')).status, 200)
  } finally {
    await api.close()
  }
})

test('login rejects unknown emails and invalid passwords with the same response', async () => {
  const api = await createAuthTestServer()

  try {
    await FakeUser.create({
      name: 'Taylor Reporter',
      email: 'taylor@example.com',
      password: await bcrypt.hash(reporterDetails.password, 12),
      role: 'Reporter',
    })

    const csrfToken = await api.getCsrfToken()
    const response = await api.request('/api/auth/login', {
      method: 'POST',
      body: { email: reporterDetails.email, password: 'wrong-password' },
      csrfToken,
    })
    const body = await response.json()
    const unknownEmail = await api.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'unknown@example.com', password: 'wrong-password' },
      csrfToken,
    })
    const unknownEmailBody = await unknownEmail.json()

    assert.equal(response.status, 401)
    assert.equal(body.error.code, 'INVALID_CREDENTIALS')
    assert.equal(body.error.message, 'Email or password is incorrect.')
    assert.equal(unknownEmail.status, 401)
    assert.equal(unknownEmailBody.error.code, body.error.code)
    assert.equal(unknownEmailBody.error.message, body.error.message)
  } finally {
    await api.close()
  }
})

test('authentication rejects missing and invalid JWT cookies', async () => {
  const api = await createAuthTestServer()

  try {
    const missing = await api.request('/api/auth/me')
    const invalid = await api.request('/api/auth/me', {
      cookie: 'fixflow_token=not-a-valid-jwt',
    })

    assert.equal(missing.status, 401)
    assert.equal(invalid.status, 401)
  } finally {
    await api.close()
  }
})

test('state-changing auth requests require CSRF token and an allowed Origin', async () => {
  const api = await createAuthTestServer()

  try {
    const csrfToken = await api.getCsrfToken()
    const missingToken = await api.request('/api/auth/register', {
      method: 'POST',
      body: reporterDetails,
    })
    const invalidOrigin = await api.request('/api/auth/register', {
      method: 'POST',
      body: reporterDetails,
      csrfToken,
      origin: 'https://untrusted.example',
    })

    assert.equal(missingToken.status, 403)
    assert.equal(invalidOrigin.status, 403)
    assert.equal(FakeUser.records.size, 0)
  } finally {
    await api.close()
  }
})

test('logout clears the JWT cookie', async () => {
  const api = await createAuthTestServer()

  try {
    const initialCsrfToken = await api.getCsrfToken()
    const login = await api.request('/api/auth/register', {
      method: 'POST',
      body: reporterDetails,
      csrfToken: initialCsrfToken,
    })
    const loginBody = await login.json()
    const logout = await api.request('/api/auth/logout', {
      method: 'POST',
      csrfToken: loginBody.csrfToken,
    })
    const logoutCookie = logout.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith('fixflow_token='))

    assert.equal(logout.status, 200)
    assert.match(logoutCookie, /Expires=Thu, 01 Jan 1970/i)
    assert.equal((await api.request('/api/auth/me')).status, 401)
  } finally {
    await api.close()
  }
})
