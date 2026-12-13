const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const { FakeUser, createAuthTestServer } = require('./helpers/createAuthTestServer')

const PASSWORD = 'global-search-test-password'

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

async function createIssue(api, csrfToken, title) {
  const response = await api.request('/api/issues', {
    method: 'POST',
    csrfToken,
    body: {
      title,
      description: `Detailed maintenance notes for ${title}.`,
      category: 'Electrical',
      priority: 'High',
    },
  })
  assert.equal(response.status, 201)
  return (await response.json()).issue
}

test('global search returns visible issues and public team profiles without private fields', async () => {
  const api = await createAuthTestServer()

  try {
    const unauthenticated = await api.request('/api/search?q=boiler')
    assert.equal(unauthenticated.status, 401)

    const reporter = await createUser('Reporter', 'search-reporter@example.com')
    const otherReporter = await createUser('Reporter', 'search-other@example.com')
    const technician = await createUser('Technician', 'search-technician@example.com')

    const reporterSession = await signIn(api, reporter)
    const visibleIssue = await createIssue(api, reporterSession.csrfToken, 'Boiler room inspection')
    const otherSession = await signIn(api, otherReporter)
    await createIssue(api, otherSession.csrfToken, 'Boiler access code')

    await signIn(api, reporter)
    const issueResponse = await api.request('/api/search?q=boiler')
    const issueResults = await issueResponse.json()
    assert.equal(issueResponse.status, 200)
    assert.deepEqual(issueResults.issues.map((issue) => issue.id), [visibleIssue.id])
    assert.equal(issueResults.issues[0].title, 'Boiler room inspection')
    assert.equal(Object.hasOwn(issueResults.issues[0], 'description'), false)

    const idResponse = await api.request(`/api/search?q=${visibleIssue.id.slice(-8)}`)
    assert.deepEqual((await idResponse.json()).issues.map((issue) => issue.id), [visibleIssue.id])

    const userResponse = await api.request('/api/search?q=search-technician')
    const userResults = await userResponse.json()
    assert.deepEqual(userResults.users.map(({ id, name, role }) => ({
      id,
      name,
      role,
    })), [{
      id: technician.id,
      name: technician.name,
      role: 'Technician',
    }])
    assert.equal(JSON.stringify(userResults).includes(technician.email), false)
    assert.equal(JSON.stringify(userResults).includes(technician.password), false)
  } finally {
    await api.close()
  }
})

test('global search validates input and treats search text literally', async () => {
  const api = await createAuthTestServer()

  try {
    const reporter = await createUser('Reporter', 'search-validation@example.com')
    await signIn(api, reporter)

    const tooShort = await api.request('/api/search?q=a')
    assert.equal(tooShort.status, 400)

    const unsupported = await api.request('/api/search?q=valid&limit=100')
    assert.equal(unsupported.status, 400)

    const literalRegex = await api.request('/api/search?q=.*')
    assert.equal(literalRegex.status, 200)
    assert.deepEqual((await literalRegex.json()).issues, [])
  } finally {
    await api.close()
  }
})
