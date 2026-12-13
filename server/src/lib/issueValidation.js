const mongoose = require('mongoose')
const AppError = require('./AppError')

const ISSUE_CATEGORIES = Object.freeze([
  'Climate control',
  'Plumbing',
  'Electrical',
  'Access & safety',
  'Fire & safety',
  'Other',
])
const ISSUE_PRIORITIES = Object.freeze(['Low', 'Medium', 'High', 'Critical'])
const ISSUE_STATUSES = Object.freeze(['Open', 'In Progress', 'Resolved', 'Closed'])
const NEXT_TECHNICIAN_STATUS = Object.freeze({
  Open: 'In Progress',
  'In Progress': 'Resolved',
  Resolved: 'Closed',
})

const ADMIN_ISSUE_FIELDS = [
  'title',
  'description',
  'category',
  'priority',
  'status',
  'assignedTechnician',
  'dueDate',
  'tags',
]
const REPORTER_ISSUE_FIELDS = [
  'title',
  'description',
  'category',
  'priority',
  'dueDate',
  'tags',
]
const ISSUE_QUERY_FIELDS = [
  'search',
  'status',
  'priority',
  'category',
  'assignedTechnician',
  'dueDate',
  'sortBy',
  'sortOrder',
  'page',
  'limit',
]

function invalidInput(code, message) {
  throw new AppError(400, code, message)
}

function requireObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalidInput('INVALID_ISSUE_INPUT', 'A JSON object is required.')
  }
}

function rejectUnknownFields(value, allowedFields) {
  const unexpected = Object.keys(value).find((field) => !allowedFields.includes(field))

  if (unexpected) {
    invalidInput('INVALID_ISSUE_FIELD', `The field "${unexpected}" cannot be changed.`)
  }
}

function normalizeText(field, value, { min, max }) {
  if (typeof value !== 'string') {
    invalidInput('INVALID_ISSUE_INPUT', `${field} must be text.`)
  }

  const normalized = value.trim()
  if (normalized.length < min || normalized.length > max) {
    invalidInput(
      'INVALID_ISSUE_INPUT',
      `${field} must be between ${min} and ${max} characters.`,
    )
  }

  return normalized
}

function validateEnum(field, value, values) {
  if (!values.includes(value)) {
    invalidInput('INVALID_ISSUE_INPUT', `${field} must be one of the supported values.`)
  }

  return value
}

function validateDueDate(value) {
  if (value === null) return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    invalidInput('INVALID_DUE_DATE', 'Due date must be a calendar date in YYYY-MM-DD format or null.')
  }
  const parsed = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    invalidInput('INVALID_DUE_DATE', 'Due date must be a valid calendar date.')
  }
  return parsed
}

function validateTags(value) {
  if (!Array.isArray(value) || value.length > 10) {
    invalidInput('INVALID_TAGS', 'Tags must be an array containing no more than 10 items.')
  }

  const tags = value.map((tag) => {
    if (typeof tag !== 'string') {
      invalidInput('INVALID_TAGS', 'Each tag must be text.')
    }
    const normalized = tag.trim()
    if (normalized.length < 1 || normalized.length > 30) {
      invalidInput('INVALID_TAGS', 'Each tag must be between 1 and 30 characters.')
    }
    return normalized
  })

  if (new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length) {
    invalidInput('INVALID_TAGS', 'Tags must be unique.')
  }
  return tags
}

function validateAssignment(value) {
  if (value === null) {
    return null
  }

  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) {
    invalidInput('INVALID_ASSIGNEE', 'Choose a valid Technician account.')
  }

  return value
}

function validateIssueId(issueId) {
  if (typeof issueId !== 'string' || !mongoose.isObjectIdOrHexString(issueId)) {
    throw new AppError(404, 'ISSUE_NOT_FOUND', 'The requested issue was not found.')
  }

  return issueId
}

function validateIssueCreate(body, role) {
  requireObject(body)

  if (!['Admin', 'Reporter'].includes(role)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to create issues.')
  }

  const allowedFields = role === 'Admin'
    ? ADMIN_ISSUE_FIELDS
    : REPORTER_ISSUE_FIELDS
  rejectUnknownFields(body, allowedFields)

  const issue = {
    title: normalizeText('Title', body.title, { min: 3, max: 120 }),
    description: normalizeText('Description', body.description, { min: 10, max: 5000 }),
    category: validateEnum('Category', body.category, ISSUE_CATEGORIES),
    priority: body.priority === undefined
      ? 'Medium'
      : validateEnum('Priority', body.priority, ISSUE_PRIORITIES),
    status: role === 'Admin' && body.status !== undefined
      ? validateEnum('Status', body.status, ISSUE_STATUSES)
      : 'Open',
    dueDate: body.dueDate === undefined ? null : validateDueDate(body.dueDate),
    tags: body.tags === undefined ? [] : validateTags(body.tags),
  }

  if (role === 'Admin' && Object.hasOwn(body, 'assignedTechnician')) {
    issue.assignedTechnician = validateAssignment(body.assignedTechnician)
  }

  return issue
}

function validateIssueUpdate(body, role) {
  requireObject(body)

  const allowedFields = role === 'Admin'
    ? ADMIN_ISSUE_FIELDS
    : role === 'Reporter'
      ? REPORTER_ISSUE_FIELDS
      : role === 'Technician'
        ? ['status']
        : []

  if (allowedFields.length === 0) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to edit issues.')
  }

  rejectUnknownFields(body, allowedFields)
  if (Object.keys(body).length === 0) {
    invalidInput('EMPTY_ISSUE_UPDATE', 'Provide at least one issue field to update.')
  }

  const changes = {}

  if (Object.hasOwn(body, 'title')) {
    changes.title = normalizeText('Title', body.title, { min: 3, max: 120 })
  }
  if (Object.hasOwn(body, 'description')) {
    changes.description = normalizeText('Description', body.description, {
      min: 10,
      max: 5000,
    })
  }
  if (Object.hasOwn(body, 'category')) {
    changes.category = validateEnum('Category', body.category, ISSUE_CATEGORIES)
  }
  if (Object.hasOwn(body, 'priority')) {
    changes.priority = validateEnum('Priority', body.priority, ISSUE_PRIORITIES)
  }
  if (Object.hasOwn(body, 'status')) {
    changes.status = validateEnum('Status', body.status, ISSUE_STATUSES)
  }
  if (Object.hasOwn(body, 'assignedTechnician')) {
    changes.assignedTechnician = validateAssignment(body.assignedTechnician)
  }
  if (Object.hasOwn(body, 'dueDate')) {
    changes.dueDate = validateDueDate(body.dueDate)
  }
  if (Object.hasOwn(body, 'tags')) {
    changes.tags = validateTags(body.tags)
  }

  return changes
}

function parseEnumQuery(query, field, values) {
  const value = query[field]

  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    invalidInput('INVALID_ISSUE_FILTER', `${field} must be a single value.`)
  }

  return validateEnum(field, value, values)
}

function parseIntegerQuery(query, field, fallback, min, max) {
  const value = query[field]

  if (value === undefined) {
    return fallback
  }

  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    invalidInput('INVALID_ISSUE_FILTER', `${field} must be between ${min} and ${max}.`)
  }

  return parsed
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function validateIssueQuery(query) {
  rejectUnknownFields(query, ISSUE_QUERY_FIELDS)
  const search = query.search === undefined ? '' : query.search

  if (typeof search !== 'string' || search.length > 100) {
    invalidInput('INVALID_ISSUE_FILTER', 'Search text must be 100 characters or fewer.')
  }

  const sortBy = query.sortBy === undefined ? 'createdAt' : query.sortBy
  if (!['createdAt', 'priority'].includes(sortBy)) {
    invalidInput('INVALID_ISSUE_FILTER', 'Sort by creation date or priority.')
  }

  const sortOrder = query.sortOrder === undefined ? 'desc' : query.sortOrder
  if (!['asc', 'desc'].includes(sortOrder)) {
    invalidInput('INVALID_ISSUE_FILTER', 'Sort order must be asc or desc.')
  }

  const assignedTechnician = query.assignedTechnician
  if (
    assignedTechnician !== undefined &&
    (typeof assignedTechnician !== 'string' ||
      !mongoose.isObjectIdOrHexString(assignedTechnician))
  ) {
    invalidInput('INVALID_ISSUE_FILTER', 'Choose a valid assigned Technician.')
  }

  return {
    search: search.trim(),
    searchExpression: search.trim()
      ? new RegExp(escapeRegExp(search.trim()), 'i')
      : null,
    status: parseEnumQuery(query, 'status', ISSUE_STATUSES),
    priority: parseEnumQuery(query, 'priority', ISSUE_PRIORITIES),
    category: parseEnumQuery(query, 'category', ISSUE_CATEGORIES),
    assignedTechnician,
    dueDate: parseEnumQuery(query, 'dueDate', ['overdue', 'today', 'upcoming', 'none']),
    sortBy,
    sortOrder,
    page: parseIntegerQuery(query, 'page', 1, 1, 1000000),
    limit: parseIntegerQuery(query, 'limit', 20, 1, 100),
  }
}

module.exports = {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  NEXT_TECHNICIAN_STATUS,
  validateIssueCreate,
  validateIssueId,
  validateIssueQuery,
  validateIssueUpdate,
}
