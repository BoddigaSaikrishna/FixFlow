const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { test } = require('node:test')
const { toCsv } = require('../src/lib/csv')
const { FakeIssue, FakeUser, createAuthTestServer } = require('./helpers/createAuthTestServer')

const PASSWORD = 'analytics-test-password'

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

function request(api, session, path, { method = 'GET', body } = {}) {
  return api.request(path, {
    method,
    body,
    cookie: session.cookie,
    csrfToken: method === 'GET' ? undefined : session.body.csrfToken,
  })
}

function issueDetails(overrides = {}) {
  return {
    title: 'Analytics test maintenance issue',
    description: 'An issue used to verify analytics calculations.',
    category: 'Plumbing',
    priority: 'Low',
    ...overrides,
  }
}

test('analytics aggregate known fixtures and enforce role visibility across APIs and CSV', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'analytics-admin@example.com')
    const reporter = await createUser('Reporter', 'analytics-owner@example.com')
    const otherReporter = await createUser('Reporter', 'analytics-other@example.com')
    const technician = await createUser('Technician', 'analytics-tech@example.com')
    const otherTechnician = await createUser('Technician', 'analytics-other-tech@example.com')
    const adminSession = await signIn(api, admin)
    const reporterSession = await signIn(api, reporter)
    const otherReporterSession = await signIn(api, otherReporter)
    const technicianSession = await signIn(api, technician)
    const range = '?from=2026-12-10&to=2026-12-12'

    const firstResponse = await request(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Reporter open plumbing issue',
        dueDate: '2026-12-31',
        tags: ['=SUM(1,1)', 'routine'],
      }),
    })
    const firstIssue = (await firstResponse.json()).issue
    const secondResponse = await request(api, reporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Reporter resolved electrical issue',
        category: 'Electrical',
      }),
    })
    const secondIssue = (await secondResponse.json()).issue
    const otherResponse = await request(api, otherReporterSession, '/api/issues', {
      method: 'POST',
      body: issueDetails({
        title: 'Other reporter critical issue',
        category: 'Electrical',
        priority: 'Critical',
      }),
    })
    const otherIssue = (await otherResponse.json()).issue

    const updateSecond = await request(api, adminSession, `/api/issues/${secondIssue.id}`, {
      method: 'PATCH',
      body: {
        status: 'Resolved',
        priority: 'High',
        assignedTechnician: technician.id,
      },
    })
    assert.equal(updateSecond.status, 200)
    const updateOther = await request(api, adminSession, `/api/issues/${otherIssue.id}`, {
      method: 'PATCH',
      body: {
        status: 'In Progress',
        assignedTechnician: otherTechnician.id,
      },
    })
    assert.equal(updateOther.status, 200)

    const createdDates = [
      [firstIssue.id, '2026-12-10T12:00:00.000Z'],
      [secondIssue.id, '2026-12-11T12:00:00.000Z'],
      [otherIssue.id, '2026-12-12T12:00:00.000Z'],
    ]
    for (const [id, value] of createdDates) {
      const saved = FakeIssue.records.get(id)
      saved.createdAt = new Date(value)
      FakeIssue.records.set(id, saved)
    }
    FakeIssue.records.get(secondIssue.id).resolvedAt = new Date('2026-12-11T13:00:00.000Z')

    const adminSummaryResponse = await request(api, adminSession, `/api/analytics/summary${range}`)
    const adminSummary = await adminSummaryResponse.json()
    assert.equal(adminSummaryResponse.status, 200)
    assert.deepEqual(adminSummary.counts, {
      total: 3,
      open: 1,
      inProgress: 1,
      resolved: 1,
      closed: 0,
      highPriority: 1,
      criticalPriority: 1,
      highAndCritical: 2,
      assignedToMe: 0,
      createdInPeriod: 3,
    })

    const distributionResponse = await request(api, adminSession, `/api/analytics/distributions${range}`)
    const distributions = await distributionResponse.json()
    assert.deepEqual(distributions.statuses, [
      { key: 'Open', count: 1 },
      { key: 'In Progress', count: 1 },
      { key: 'Resolved', count: 1 },
      { key: 'Closed', count: 0 },
    ])
    assert.deepEqual(distributions.priorities, [
      { key: 'Low', count: 1 },
      { key: 'Medium', count: 0 },
      { key: 'High', count: 1 },
      { key: 'Critical', count: 1 },
    ])
    assert.deepEqual(distributions.categories, [
      { key: 'Climate control', count: 0 },
      { key: 'Plumbing', count: 1 },
      { key: 'Electrical', count: 2 },
      { key: 'Access & safety', count: 0 },
      { key: 'Fire & safety', count: 0 },
      { key: 'Other', count: 0 },
    ])

    const trendsResponse = await request(api, adminSession, `/api/analytics/trends${range}`)
    const trends = await trendsResponse.json()
    assert.deepEqual(trends.created, [
      { _id: '2026-12-10', count: 1 },
      { _id: '2026-12-11', count: 1 },
      { _id: '2026-12-12', count: 1 },
    ])
    assert.equal(trends.resolved.length, 1)

    const workloadResponse = await request(api, adminSession, `/api/analytics/workload${range}`)
    const { workload } = await workloadResponse.json()
    assert.ok(workload.some((entry) => entry.technicianId === technician.id && entry.count === 1))
    assert.ok(workload.some((entry) => entry.technicianId === otherTechnician.id && entry.count === 1))

    const filteredSummaryResponse = await request(
      api,
      adminSession,
      `/api/analytics/summary${range}&status=Resolved&priority=High&category=Electrical&assignedTechnician=${technician.id}`,
    )
    assert.equal((await filteredSummaryResponse.json()).counts.total, 1)
    const filteredCsvResponse = await request(
      api,
      adminSession,
      `/api/reports/issues.csv${range}&status=Resolved&priority=High&category=Electrical&assignedTechnician=${technician.id}`,
    )
    const filteredCsv = await filteredCsvResponse.text()
    assert.match(filteredCsv, /Reporter resolved electrical issue/)
    assert.doesNotMatch(filteredCsv, /Reporter open plumbing issue|Other reporter critical issue/)

    const reporterSummary = await request(api, reporterSession, `/api/analytics/summary${range}`)
    assert.equal((await reporterSummary.json()).counts.total, 2)
    const forbiddenTechnicianFilter = await request(
      api,
      reporterSession,
      `/api/analytics/summary${range}&assignedTechnician=${technician.id}`,
    )
    assert.equal(forbiddenTechnicianFilter.status, 403)
    const technicianSummary = await request(api, technicianSession, `/api/analytics/summary${range}`)
    const technicianSummaryBody = await technicianSummary.json()
    assert.equal(technicianSummaryBody.counts.total, 1)
    assert.equal(technicianSummaryBody.counts.assignedToMe, 1)
    const otherTechWorkload = await request(api, technicianSession, `/api/analytics/workload${range}`)
    assert.deepEqual((await otherTechWorkload.json()).workload, [
      { technicianId: technician.id, technicianName: technician.name, count: 1 },
    ])

    const csvResponse = await request(api, reporterSession, `/api/reports/issues.csv${range}`)
    const csv = await csvResponse.text()
    assert.equal(csvResponse.status, 200)
    assert.equal(csvResponse.headers.get('content-type'), 'text/csv; charset=utf-8')
    assert.match(csv, /Reporter open plumbing issue/)
    assert.match(csv, /Reporter resolved electrical issue/)
    assert.doesNotMatch(csv, /Other reporter critical issue/)
    assert.doesNotMatch(csv, /analytics-owner@example\.com/)
    assert.match(csv, /"Issue ID","Title","Description".*"Due Date","Tags"/)
    assert.match(csv, /"2026-12-31","'=SUM\(1,1\); routine"/)

    const invalidRange = await request(api, adminSession, '/api/analytics/summary?from=2026-12-12&to=2026-12-10')
    assert.equal(invalidRange.status, 400)
    const invalidDate = await request(api, adminSession, '/api/analytics/trends?from=2026-02-30&to=2026-03-01')
    assert.equal(invalidDate.status, 400)
    const invalidFilter = await request(api, adminSession, '/api/analytics/distributions?priority=Urgent')
    assert.equal(invalidFilter.status, 400)
    const unknownField = await request(api, adminSession, '/api/reports/issues.csv?email=true')
    assert.equal(unknownField.status, 400)

    assert.ok(firstIssue.id)
  } finally {
    await api.close()
  }
})

test('empty analytics results and CSV export return safe zero-value responses', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'analytics-empty-admin@example.com')
    const session = await signIn(api, admin)
    const range = '?from=2026-12-10&to=2026-12-12'

    const summaryResponse = await request(api, session, `/api/analytics/summary${range}`)
    const { counts } = await summaryResponse.json()
    assert.equal(summaryResponse.status, 200)
    assert.equal(counts.total, 0)
    assert.equal(counts.createdInPeriod, 0)
    assert.equal(counts.highAndCritical, 0)

    const distributionsResponse = await request(api, session, `/api/analytics/distributions${range}`)
    const distributions = await distributionsResponse.json()
    assert.ok(distributions.statuses.every((entry) => entry.count === 0))
    assert.ok(distributions.priorities.every((entry) => entry.count === 0))
    assert.ok(distributions.categories.every((entry) => entry.count === 0))

    const trendsResponse = await request(api, session, `/api/analytics/trends${range}`)
    assert.deepEqual(await trendsResponse.json(), { created: [], resolved: [] })
    const csvResponse = await request(api, session, `/api/reports/issues.csv${range}`)
    assert.equal(await csvResponse.text(), '"Issue ID","Title","Description","Category","Priority","Status","Reporter","Assigned Technician","Due Date","Tags","Created At","Updated At","Resolved At"')
    assert.equal(csvResponse.headers.get('x-export-truncated'), null)
  } finally {
    await api.close()
  }
})

test('analytics date ranges include both UTC boundary dates and exclude adjacent dates', async () => {
  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'analytics-boundary-admin@example.com')
    const session = await signIn(api, admin)
    const dates = [
      ['outside-before', '2026-12-09T23:59:59.999Z'],
      ['inclusive-start', '2026-12-10T00:00:00.000Z'],
      ['inclusive-end', '2026-12-12T23:59:59.999Z'],
      ['outside-after', '2026-12-13T00:00:00.000Z'],
    ]
    for (const [index, [title, date]] of dates.entries()) {
      const id = (index + 1).toString(16).padStart(24, '0')
      const timestamp = new Date(date)
      FakeIssue.records.set(id, new FakeIssue({
        _id: id,
        title,
        description: 'Date boundary fixture.',
        category: 'Other',
        priority: 'Low',
        status: 'Open',
        reporter: admin.id,
        createdAt: timestamp,
        updatedAt: timestamp,
      }))
    }

    const range = '?from=2026-12-10&to=2026-12-12'
    const summaryResponse = await request(api, session, `/api/analytics/summary${range}`)
    const { counts } = await summaryResponse.json()
    assert.equal(counts.total, 4)
    assert.equal(counts.createdInPeriod, 2)

    const trendsResponse = await request(api, session, `/api/analytics/trends${range}`)
    assert.deepEqual((await trendsResponse.json()).created, [
      { _id: '2026-12-10', count: 1 },
      { _id: '2026-12-12', count: 1 },
    ])

    const csvResponse = await request(api, session, `/api/reports/issues.csv${range}`)
    const csv = await csvResponse.text()
    assert.match(csv, /inclusive-start/)
    assert.match(csv, /inclusive-end/)
    assert.doesNotMatch(csv, /outside-before|outside-after/)
  } finally {
    await api.close()
  }
})

test('CSV export escapes formulas and caps results at the configured row limit', async () => {
  assert.equal(
    toCsv([['=SUM(A1:A2)', '  +run', '\t@value', '-1', 'a,"quoted"']]),
    '"\'=SUM(A1:A2)","\'  +run","\'\t@value","\'-1","a,""quoted"""',
  )

  const api = await createAuthTestServer()

  try {
    const admin = await createUser('Admin', 'analytics-export-admin@example.com')
    const session = await signIn(api, admin)
    const createdAt = new Date('2026-12-11T12:00:00.000Z')
    for (let index = 1; index <= 5001; index += 1) {
      const id = index.toString(16).padStart(24, '0')
      FakeIssue.records.set(id, new FakeIssue({
        _id: id,
        title: `Capped export issue ${index}`,
        description: 'Export limit fixture.',
        category: 'Other',
        priority: 'Low',
        status: 'Open',
        reporter: admin.id,
        createdAt,
        updatedAt: createdAt,
      }))
    }

    const response = await request(api, session, '/api/reports/issues.csv?from=2026-12-10&to=2026-12-12')
    const csv = await response.text()
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('x-export-limit'), '5000')
    assert.equal(response.headers.get('x-export-truncated'), 'true')
    assert.equal(csv.split('\r\n').length, 5001)
    assert.match(csv, /Capped export issue 5001/)
    assert.doesNotMatch(csv, /Capped export issue 1"/)
  } finally {
    await api.close()
  }
})
