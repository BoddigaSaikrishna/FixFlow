const mongoose = require('mongoose')
const AppError = require('./AppError')
const {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} = require('./issueValidation')

const ANALYTICS_QUERY_FIELDS = [
  'from',
  'to',
  'status',
  'priority',
  'category',
  'assignedTechnician',
]
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_RANGE_DAYS = 366
const EXPORT_ROW_LIMIT = 5000

function parseDate(value, field, fallback) {
  if (value === undefined) {
    return fallback
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', `${field} must use YYYY-MM-DD format.`)
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', `${field} must be a valid calendar date.`)
  }
  return date
}

function parseEnum(query, field, allowed) {
  const value = query[field]
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', `${field} is not a supported value.`)
  }
  return value
}

function validateAnalyticsQuery(query) {
  const unknownField = Object.keys(query).find((field) => !ANALYTICS_QUERY_FIELDS.includes(field))
  if (unknownField) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', `The field "${unknownField}" is not supported.`)
  }

  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const from = parseDate(query.from, 'from', new Date(today.getTime() - 29 * DAY_MS))
  const to = parseDate(query.to, 'to', today)
  if (from > to) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', 'The start date must not be after the end date.')
  }
  const days = Math.floor((to.getTime() - from.getTime()) / DAY_MS) + 1
  if (days > MAX_RANGE_DAYS) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', `Date ranges may not exceed ${MAX_RANGE_DAYS} days.`)
  }

  const assignedTechnician = query.assignedTechnician
  if (
    assignedTechnician !== undefined &&
    (typeof assignedTechnician !== 'string' ||
      !mongoose.isObjectIdOrHexString(assignedTechnician))
  ) {
    throw new AppError(400, 'INVALID_ANALYTICS_FILTER', 'Choose a valid assigned Technician.')
  }

  return {
    from,
    to,
    endExclusive: new Date(to.getTime() + DAY_MS),
    status: parseEnum(query, 'status', ISSUE_STATUSES),
    priority: parseEnum(query, 'priority', ISSUE_PRIORITIES),
    category: parseEnum(query, 'category', ISSUE_CATEGORIES),
    assignedTechnician,
  }
}

module.exports = {
  EXPORT_ROW_LIMIT,
  MAX_RANGE_DAYS,
  validateAnalyticsQuery,
}
