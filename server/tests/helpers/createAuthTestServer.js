const crypto = require('node:crypto')
const { once } = require('node:events')
const { createApp } = require('../../src/app')

const TEST_ORIGIN = 'http://localhost:5173'
const testConfig = {
  jwtSecret: 'test-jwt-secret-with-more-than-thirty-two-bytes',
  csrfSecret: 'test-csrf-secret-with-more-than-thirty-two-bytes',
  jwtTtlSeconds: 1800,
  jwtCookieMaxAgeMs: 1800000,
  csrfSessionMaxAgeMs: 86400000,
  clientOrigins: [TEST_ORIGIN],
  cookieSecure: false,
}

class FakeQuery {
  constructor(execute) {
    this.execute = execute
    this.limitCount = null
  }

  select() {
    return this
  }

  session() {
    return this
  }

  sort(sortSpec) {
    this.sortSpec = sortSpec
    return this
  }

  limit(count) {
    this.limitCount = count
    return this
  }

  then(resolve, reject) {
    return Promise.resolve()
      .then(this.execute)
      .then((result) => {
        if (!Array.isArray(result)) return result
        let ordered = [...result]
        if (this.sortSpec) {
          ordered.sort((left, right) => {
            for (const [field, direction] of Object.entries(this.sortSpec)) {
              const leftValue = left[field]
              const rightValue = right[field]
              if (leftValue !== rightValue) {
                return (leftValue < rightValue ? -1 : 1) * direction
              }
            }
            return 0
          })
        }
        return this.limitCount === null ? ordered : ordered.slice(0, this.limitCount)
      })
      .then(resolve, reject)
  }
}

class FakeUser {
  constructor(data) {
    Object.assign(this, data)
    this._id = data._id || crypto.randomBytes(12).toString('hex')
    this.id = this._id
    this.createdAt = data.createdAt || new Date()
    this.notificationPreferences = data.notificationPreferences || {
      assignments: true,
      statusChanges: true,
      comments: true,
    }
  }

  toObject() {
    return {
      _id: this._id,
      name: this.name,
      email: this.email,
      password: this.password,
      role: this.role,
      notificationPreferences: this.notificationPreferences,
      createdAt: this.createdAt,
    }
  }

  async save() {
    FakeUser.records.set(String(this._id), this)
    return this
  }
}

function referencedId(value) {
  if (!value) {
    return value
  }
  return value._id || value.id || value
}

function matchesIssueFilter(issue, filter) {
  return Object.entries(filter).every(([field, expected]) => {
    if (field === '$and') {
      return expected.every((part) => matchesIssueFilter(issue, part))
    }
    if (field === '$or') {
      return expected.some((part) => matchesIssueFilter(issue, part))
    }
    if (field === '$expr') {
      const regexMatch = expected.$regexMatch
      return regexMatch?.input?.$toString === '$_id' &&
        new RegExp(regexMatch.regex, regexMatch.options).test(String(issue._id))
    }

    const actual = field === '_id'
      ? issue._id
      : field === 'reporter' || field === 'assignedTechnician'
        ? referencedId(issue[field])
        : issue[field]
    if (expected instanceof RegExp) {
      return expected.test(String(actual || ''))
    }
    if (
      expected &&
      typeof expected === 'object' &&
      Object.keys(expected).some((key) => key.startsWith('$'))
    ) {
      if (expected.$gte !== undefined && new Date(actual) < new Date(expected.$gte)) {
        return false
      }
      if (expected.$gt !== undefined && new Date(actual) <= new Date(expected.$gt)) {
        return false
      }
      if (expected.$lt !== undefined && new Date(actual) >= new Date(expected.$lt)) {
        return false
      }
      if (expected.$lte !== undefined && new Date(actual) > new Date(expected.$lte)) {
        return false
      }
      if (expected.$in && !expected.$in.some((value) => String(value) === String(actual))) {
        return false
      }
      return true
    }
    if (actual == null || expected == null) {
      return actual == null && expected == null
    }
    return String(actual) === String(expected)
  })
}

function cloneIssue(issue) {
  return new FakeIssue({
    _id: issue._id,
    title: issue.title,
    description: issue.description,
    category: issue.category,
    priority: issue.priority,
    status: issue.status,
    reporter: referencedId(issue.reporter),
    assignedTechnician: referencedId(issue.assignedTechnician),
    dueDate: issue.dueDate || null,
    tags: issue.tags || [],
    resolvedAt: issue.resolvedAt,
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
  })
}

class FakeIssueQuery {
  constructor(execute) {
    this.execute = execute
    this.sortSpec = null
    this.skipCount = 0
    this.limitCount = null
    this.populatePaths = []
  }

  populate(path, select) {
    const paths = Array.isArray(path) ? path : [{ path, select }]
    this.populatePaths.push(...paths)
    return this
  }

  select() {
    return this
  }

  sort(sortSpec) {
    this.sortSpec = sortSpec
    return this
  }

  skip(count) {
    this.skipCount = count
    return this
  }

  limit(count) {
    this.limitCount = count
    return this
  }

  then(resolve, reject) {
    return Promise.resolve()
      .then(this.execute)
      .then(async (result) => {
        if (this.populatePaths.length > 0 && result) {
          await FakeIssue.populate(result, this.populatePaths)
        }
        if (!Array.isArray(result)) {
          return result
        }

        const sorted = [...result]
        if (this.sortSpec) {
          sorted.sort((left, right) => {
            for (const [field, direction] of Object.entries(this.sortSpec)) {
              const leftValue = left[field]
              const rightValue = right[field]
              const comparison = leftValue < rightValue
                ? -1
                : leftValue > rightValue
                  ? 1
                  : 0
              if (comparison) {
                return comparison * direction
              }
            }
            return 0
          })
        }

        const page = sorted.slice(this.skipCount)
        return this.limitCount === null ? page : page.slice(0, this.limitCount)
      })
      .then(resolve, reject)
  }
}

class FakeIssue {
  constructor(data) {
    Object.assign(this, data)
    this._id = data._id || crypto.randomBytes(12).toString('hex')
    this.id = this._id
    this.reporter = referencedId(data.reporter)
    this.assignedTechnician = referencedId(data.assignedTechnician) || null
    this.dueDate = data.dueDate || null
    this.tags = data.tags || []
    this.createdAt = data.createdAt || new Date()
    this.updatedAt = data.updatedAt || this.createdAt
    this.resolvedAt = data.resolvedAt || null
  }

  async save() {
    this.updatedAt = new Date()
    FakeIssue.records.set(String(this._id), cloneIssue(this))
    return this
  }

  async populate(paths) {
    await FakeIssue.populate(this, paths)
    return this
  }
}

function createFakeCollection(populatedUserField) {
  const records = new Map()

  function matchesFilter(document, filter) {
    return Object.entries(filter).every(([field, expected]) => {
      const actual = referencedId(document[field])
      if (expected?.$in) {
        return expected.$in.some((value) =>
          String(referencedId(value)) === String(actual),
        )
      }
      if (actual == null || expected == null) return actual == null && expected == null
      return String(actual) === String(referencedId(expected))
    })
  }

  function makeDocument(data) {
    const document = {
      ...data,
      _id: data._id || crypto.randomBytes(12).toString('hex'),
      id: data._id || data.id,
      createdAt: data.createdAt || new Date(Date.now() + records.size),
      updatedAt: data.updatedAt || new Date(Date.now() + records.size),
    }

    document.id = document._id
    document.populate = async (path, select) => {
      await populateDocument(document, path, select)
      return document
    }
    return document
  }

  function populateDocument(document, path, select) {
    const userId = referencedId(document[path])
    const user = userId ? FakeUser.records.get(String(userId)) : null
    document[path] = user
      ? { _id: user._id, id: user.id, name: user.name }
      : null
    if (select && !String(select).split(/\s+/).includes('name') && document[path]) {
      delete document[path].name
    }
  }

  class Query {
    constructor(execute) {
      this.execute = execute
      this.sortSpec = null
      this.skipCount = 0
      this.limitCount = null
      this.populatePaths = []
    }

    sort(sortSpec) {
      this.sortSpec = sortSpec
      return this
    }

    skip(count) {
      this.skipCount = count
      return this
    }

    limit(count) {
      this.limitCount = count
      return this
    }

    populate(path, select) {
      this.populatePaths.push({ path, select })
      return this
    }

    then(resolve, reject) {
      return Promise.resolve()
        .then(this.execute)
        .then((result) => {
          const documents = Array.isArray(result) ? result : result ? [result] : []
          for (const document of documents) {
            for (const { path, select } of this.populatePaths) {
              populateDocument(document, path, select)
            }
          }

          if (!Array.isArray(result) || !result) {
            return result
          }

          let ordered = [...result]
          if (this.sortSpec) {
            ordered.sort((left, right) => {
              for (const [field, direction] of Object.entries(this.sortSpec)) {
                const leftValue = left[field]
                const rightValue = right[field]
                const comparison = leftValue < rightValue
                  ? -1
                  : leftValue > rightValue
                    ? 1
                    : 0
                if (comparison) return comparison * direction
              }
              return 0
            })
          }
          ordered = ordered.slice(this.skipCount)
          return this.limitCount === null ? ordered : ordered.slice(0, this.limitCount)
        })
        .then(resolve, reject)
    }
  }

  const Model = {
    records,
    async create(data) {
      const document = makeDocument(data)
      records.set(String(document._id), document)
      return document
    },
    find(filter = {}) {
      return new Query(() =>
        [...records.values()]
          .filter((document) => matchesFilter(document, filter))
          .map((document) => makeDocument(document)),
      )
    },
    findById(id) {
      return new Query(() => {
        const document = records.get(String(id))
        return document ? makeDocument(document) : null
      })
    },
    findOneAndUpdate(filter, update) {
      return new Query(() => {
        const document = [...records.values()].find((item) =>
          matchesFilter(item, filter),
        )
        if (!document) return null
        Object.assign(document, update.$set)
        document.updatedAt = new Date()
        records.set(String(document._id), document)
        return makeDocument(document)
      })
    },
    async deleteOne(filter) {
      const document = [...records.values()].find((item) =>
        matchesFilter(item, filter),
      )
      if (!document) return { deletedCount: 0 }
      records.delete(String(document._id))
      return { deletedCount: 1 }
    },
    countDocuments(filter = {}) {
      return new Query(() =>
        [...records.values()].filter((document) => matchesFilter(document, filter)).length,
      )
    },
    async updateMany(filter, update) {
      let modifiedCount = 0
      for (const document of records.values()) {
        if (matchesFilter(document, filter)) {
          Object.assign(document, update.$set)
          modifiedCount += 1
        }
      }
      return { acknowledged: true, modifiedCount, nModified: modifiedCount }
    },
    reset() {
      records.clear()
    },
  }

  Model.populatedUserField = populatedUserField
  return Model
}

FakeUser.records = new Map()
FakeIssue.records = new Map()
const FakeComment = createFakeCollection('author')
const FakeActivity = createFakeCollection('actor')
const FakeNotification = createFakeCollection('actor')
let transactionTail = Promise.resolve()

class FakeSession {
  async withTransaction(callback) {
    const previousTransaction = transactionTail
    let releaseTransaction
    transactionTail = new Promise((resolve) => {
      releaseTransaction = resolve
    })
    await previousTransaction

    try {
      return await callback()
    } finally {
      releaseTransaction()
    }
  }

  async endSession() {}
}

FakeUser.db = {
  startSession: async () => new FakeSession(),
}

FakeUser.waitForConcurrentSessions = (expectedCount) => {
  let releaseBarrier
  let startedSessions = 0
  const barrier = new Promise((resolve) => {
    releaseBarrier = resolve
  })

  FakeUser.db.startSession = async () => {
    startedSessions += 1
    if (startedSessions === expectedCount) {
      releaseBarrier()
    }
    await barrier
    return new FakeSession()
  }
}

FakeUser.reset = () => {
  FakeUser.records.clear()
  transactionTail = Promise.resolve()
  FakeUser.db.startSession = async () => new FakeSession()
}

FakeUser.create = async (data) => {
  if ([...FakeUser.records.values()].some((user) => user.email === data.email)) {
    const error = new Error('Duplicate email')
    error.code = 11000
    throw error
  }

  const user = new FakeUser(data)
  FakeUser.records.set(String(user._id), user)
  return user
}

FakeUser.findOne = (filter) =>
  new FakeQuery(() =>
    [...FakeUser.records.values()].find((user) =>
      Object.entries(filter).every(([key, value]) => user[key] === value),
    ) || null,
  )

FakeUser.findById = (id) =>
  new FakeQuery(() => FakeUser.records.get(String(id)) || null)

FakeUser.find = (filter = {}) =>
  new FakeQuery(() =>
    [...FakeUser.records.values()].filter((user) =>
      Object.entries(filter).every(([key, value]) =>
        value instanceof RegExp
          ? value.test(String(user[key] || ''))
          : user[key] === value,
      ),
    ),
  )

FakeUser.countDocuments = (filter = {}) =>
  new FakeQuery(
    () =>
      [...FakeUser.records.values()].filter((user) =>
        Object.entries(filter).every(([key, value]) => user[key] === value),
      ).length,
  )

const fakeAdminRoleLock = {
  records: new Map(),

  async updateOne(filter, update, { upsert = false } = {}) {
    let lock = this.records.get(filter._id)

    if (!lock && upsert) {
      lock = { version: 0 }
      this.records.set(filter._id, lock)
    }

    if (lock && update.$inc?.version) {
      lock.version += update.$inc.version
    }

    return { acknowledged: true }
  },

  reset() {
    this.records.clear()
  },
}

FakeIssue.find = (filter = {}) =>
  new FakeIssueQuery(() =>
    [...FakeIssue.records.values()]
      .filter((issue) => matchesIssueFilter(issue, filter))
      .map(cloneIssue),
  )

FakeIssue.findOne = (filter = {}) =>
  new FakeIssueQuery(() => {
    const issue = [...FakeIssue.records.values()]
      .find((record) => matchesIssueFilter(record, filter))
    return issue ? cloneIssue(issue) : null
  })

FakeIssue.findOneAndUpdate = (filter, update) =>
  new FakeIssueQuery(() => {
    const issue = [...FakeIssue.records.values()]
      .find((record) => matchesIssueFilter(record, filter))
    if (!issue) {
      return null
    }

    Object.assign(issue, update.$set)
    issue.updatedAt = new Date()
    FakeIssue.records.set(String(issue._id), issue)
    return cloneIssue(issue)
  })

FakeIssue.deleteOne = async (filter) => {
  const issue = [...FakeIssue.records.values()]
    .find((record) => matchesIssueFilter(record, filter))
  if (!issue) {
    return { deletedCount: 0 }
  }

  FakeIssue.records.delete(String(issue._id))
  return { deletedCount: 1 }
}

FakeIssue.countDocuments = (filter = {}) =>
  new FakeIssueQuery(() =>
    [...FakeIssue.records.values()]
      .filter((issue) => matchesIssueFilter(issue, filter))
      .length,
  )

FakeIssue.aggregate = async (pipeline) => {
  let issues = [...FakeIssue.records.values()]
    .filter((issue) => matchesIssueFilter(
      issue,
      pipeline.find((stage) => stage.$match)?.$match || {},
    ))
    .map(cloneIssue)

  for (const stage of pipeline) {
    if (stage.$addFields?.priorityRank) {
      const priorityRanks = { Low: 1, Medium: 2, High: 3, Critical: 4 }
      issues = issues.map((issue) => ({
        ...issue,
        priorityRank: priorityRanks[issue.priority] || 0,
      }))
    } else if (stage.$group) {
      const groups = new Map()
      for (const issue of issues) {
        const key = resolveAggregateExpression(stage.$group._id, issue)
        const mapKey = key == null ? 'null' : String(key)
        if (!groups.has(mapKey)) {
          groups.set(mapKey, { _id: key })
        }
        const group = groups.get(mapKey)
        for (const [field, accumulator] of Object.entries(stage.$group)) {
          if (field === '_id' || accumulator.$sum === undefined) continue
          const value = resolveAggregateExpression(accumulator.$sum, issue)
          group[field] = (group[field] || 0) + Number(value || 0)
        }
      }
      issues = [...groups.values()]
    } else if (stage.$sort) {
      const [field, direction] = Object.entries(stage.$sort)[0]
      issues.sort((left, right) => {
        const comparison = left[field] < right[field]
          ? -1
          : left[field] > right[field]
            ? 1
            : 0
        return comparison * direction
      })
    } else if (stage.$skip !== undefined) {
      issues = issues.slice(stage.$skip)
    } else if (stage.$limit !== undefined) {
      issues = issues.slice(0, stage.$limit)
    } else if (stage.$project?.priorityRank === 0) {
      issues = issues.map(({ priorityRank: _priorityRank, ...issue }) => issue)
    }
  }

  return issues
}

function resolveAggregateExpression(expression, document) {
  if (typeof expression === 'string' && expression.startsWith('$')) {
    return document[expression.slice(1)]
  }
  if (Array.isArray(expression)) {
    return expression.map((item) => resolveAggregateExpression(item, document))
  }
  if (!expression || typeof expression !== 'object' || expression instanceof Date) {
    return expression
  }

  if (expression.$cond) {
    const [condition, whenTrue, whenFalse] = expression.$cond
    return resolveAggregateExpression(condition, document)
      ? resolveAggregateExpression(whenTrue, document)
      : resolveAggregateExpression(whenFalse, document)
  }
  if (expression.$eq) {
    const [left, right] = resolveAggregateExpression(expression.$eq, document)
    return String(left) === String(right)
  }
  if (expression.$gte) {
    const [left, right] = resolveAggregateExpression(expression.$gte, document)
    return new Date(left) >= new Date(right)
  }
  if (expression.$lt) {
    const [left, right] = resolveAggregateExpression(expression.$lt, document)
    return new Date(left) < new Date(right)
  }
  if (expression.$and) {
    return expression.$and.every((item) =>
      resolveAggregateExpression(item, document),
    )
  }
  if (expression.$dateToString) {
    const dateOptions = expression.$dateToString
    const date = resolveAggregateExpression(dateOptions.date, document)
    return date ? new Date(date).toISOString().slice(0, 10) : null
  }
  return expression
}

FakeIssue.populate = async (documents, paths = []) => {
  const list = Array.isArray(documents) ? documents : [documents]
  const selections = new Map(
    paths.map(({ path, select }) => [
      path,
      new Set(String(select || '').split(/\s+/).filter(Boolean)),
    ]),
  )

  for (const issue of list) {
    for (const field of ['reporter', 'assignedTechnician']) {
      const id = referencedId(issue[field])
      const user = id ? FakeUser.records.get(String(id)) : null
      if (!user) {
        issue[field] = null
        continue
      }

      const selectedFields = selections.get(field) || new Set()
      const populatedUser = { _id: user._id, id: user.id }
      for (const property of selectedFields) {
        if (Object.hasOwn(user, property)) {
          populatedUser[property] = user[property]
        }
      }
      issue[field] = populatedUser
    }
  }
  return documents
}

async function createAuthTestServer() {
  FakeUser.reset()
  FakeIssue.records.clear()
  FakeComment.reset()
  FakeActivity.reset()
  FakeNotification.reset()
  fakeAdminRoleLock.reset()
  const app = createApp({
    User: FakeUser,
    AdminRoleLock: fakeAdminRoleLock,
    Activity: FakeActivity,
    Comment: FakeComment,
    Issue: FakeIssue,
    Notification: FakeNotification,
    config: testConfig,
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')

  const cookies = new Map()
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  async function request(path, options = {}) {
    const headers = {
      Origin: options.origin || TEST_ORIGIN,
      ...(options.headers || {}),
    }

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }

    if (options.csrfToken) {
      headers['X-CSRF-Token'] = options.csrfToken
    }

    const cookieHeader = options.cookie || [...cookies.entries()]
      .map(([name, value]) => `${name}=${value}`)
      .join('; ')

    if (cookieHeader) {
      headers.Cookie = cookieHeader
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })

    for (const setCookie of response.headers.getSetCookie()) {
      const [pair] = setCookie.split(';')
      const separator = pair.indexOf('=')
      const name = pair.slice(0, separator)
      const value = pair.slice(separator + 1)

      if (value) {
        cookies.set(name, value)
      } else {
        cookies.delete(name)
      }
    }

    return response
  }

  async function getCsrfToken() {
    const response = await request('/api/auth/csrf')
    const body = await response.json()
    return body.csrfToken
  }

  return {
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    }),
    cookies,
    getCsrfToken,
    request,
  }
}

module.exports = {
  FakeUser,
  FakeIssue,
  FakeComment,
  FakeActivity,
  FakeNotification,
  fakeAdminRoleLock,
  TEST_ORIGIN,
  createAuthTestServer,
}
