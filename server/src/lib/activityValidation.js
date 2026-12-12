const AppError = require('./AppError')
const { validateIssueId } = require('./issueValidation')

function validateActivityQuery(query) {
  const unknownField = Object.keys(query).find((field) => !['page', 'limit'].includes(field))
  if (unknownField) {
    throw new AppError(400, 'INVALID_ACTIVITY_FILTER', `The field "${unknownField}" is not supported.`)
  }

  function parseInteger(field, fallback, maximum) {
    const raw = query[field]
    if (raw === undefined) {
      return fallback
    }

    const value = Number(raw)
    if (!Number.isInteger(value) || value < 1 || value > maximum) {
      throw new AppError(400, 'INVALID_ACTIVITY_FILTER', `${field} must be between 1 and ${maximum}.`)
    }
    return value
  }

  return {
    page: parseInteger('page', 1, 1000000),
    limit: parseInteger('limit', 50, 100),
  }
}

module.exports = { validateActivityQuery, validateIssueId }
