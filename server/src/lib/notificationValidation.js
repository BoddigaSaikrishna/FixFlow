const mongoose = require('mongoose')
const AppError = require('./AppError')

const QUERY_FIELDS = ['page', 'limit']

function validateNotificationQuery(query) {
  const unknown = Object.keys(query).find((field) => !QUERY_FIELDS.includes(field))
  if (unknown) {
    throw new AppError(400, 'INVALID_NOTIFICATION_QUERY', `The field "${unknown}" is not supported.`)
  }

  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)
  if (!Number.isInteger(page) || page < 1 || page > 1000000) {
    throw new AppError(400, 'INVALID_NOTIFICATION_QUERY', 'page must be a positive integer.')
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new AppError(400, 'INVALID_NOTIFICATION_QUERY', 'limit must be between 1 and 50.')
  }
  return { page, limit }
}

function validateNotificationId(notificationId) {
  if (typeof notificationId !== 'string' || !mongoose.isObjectIdOrHexString(notificationId)) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'The requested notification was not found.')
  }
  return new mongoose.Types.ObjectId(notificationId)
}

module.exports = { validateNotificationId, validateNotificationQuery }
