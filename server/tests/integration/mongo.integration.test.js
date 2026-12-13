const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const test = require('node:test')
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')

const testUri = process.env.MONGODB_TEST_URI

function assertTestDatabase(uri) {
  let parsedUri
  let databaseName
  try {
    parsedUri = new URL(uri)
    databaseName = decodeURIComponent(parsedUri.pathname.split('/').filter(Boolean)[0] || '')
  } catch {
    throw new Error('MONGODB_TEST_URI must be a valid MongoDB connection URI.')
  }

  if (!['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol)) {
    throw new Error('MONGODB_TEST_URI must use the MongoDB URI scheme.')
  }

  if (databaseName !== 'fixflow_test') {
    throw new Error('MONGODB_TEST_URI must select the dedicated fixflow_test database.')
  }
}

test('MongoDB integration URI requires the dedicated test database', () => {
  assert.doesNotThrow(() => assertTestDatabase('mongodb://localhost:27017/fixflow_test'))
  assert.doesNotThrow(() => assertTestDatabase('mongodb+srv://cluster.example/fixflow_test'))
  assert.throws(
    () => assertTestDatabase('mongodb://localhost:27017/production_test'),
    /dedicated fixflow_test database/,
  )
  assert.throws(
    () => assertTestDatabase('mongodb://localhost:27017/contest'),
    /dedicated fixflow_test database/,
  )
  assert.throws(
    () => assertTestDatabase('https://localhost/fixflow_test'),
    /MongoDB URI scheme/,
  )
})

test('MongoDB persists an issue and populates its reporter', { skip: !testUri }, async () => {
  assertTestDatabase(testUri)

  try {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 10000 })
  } catch {
    throw new Error('Could not connect using MONGODB_TEST_URI; connection details were redacted.')
  }

  const User = require('../../src/models/User')
  const Issue = require('../../src/models/Issue')
  let userId
  let issueId

  try {
    const user = await User.create({
      name: 'Integration Reporter',
      email: `fixflow-it-${randomUUID()}@example.invalid`,
      password: await bcrypt.hash(randomUUID(), 12),
      role: 'Reporter',
    })
    userId = user._id

    const issue = await Issue.create({
      title: 'Integration test maintenance issue',
      description: 'Verifies MongoDB persistence and the reporter reference.',
      category: 'Other',
      priority: 'Low',
      status: 'Open',
      reporter: user._id,
      dueDate: new Date('2026-12-31T00:00:00.000Z'),
      tags: ['integration', 'maintenance'],
    })
    issueId = issue._id

    const persistedIssue = await Issue.findById(issueId).populate('reporter', 'name role')
    assert.ok(persistedIssue)
    assert.equal(persistedIssue.title, issue.title)
    assert.equal(persistedIssue.reporter.name, user.name)
    assert.equal(persistedIssue.reporter.role, 'Reporter')
    assert.equal(persistedIssue.dueDate.toISOString(), '2026-12-31T00:00:00.000Z')
    assert.deepEqual(persistedIssue.tags, ['integration', 'maintenance'])
    assert.equal((await User.findById(userId)).password, undefined)
  } finally {
    if (issueId) {
      await Issue.deleteOne({ _id: issueId })
    }
    if (userId) {
      await User.deleteOne({ _id: userId })
    }
    await mongoose.disconnect()
  }
})
