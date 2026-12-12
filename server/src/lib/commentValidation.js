const AppError = require('./AppError')
const { validateIssueId } = require('./issueValidation')

const MAX_COMMENT_LENGTH = 2000
const COMMENT_QUERY_FIELDS = ['page', 'limit']

function validateCommentInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_COMMENT_INPUT', 'A JSON object is required.')
  }

  const unknownField = Object.keys(body).find((field) => field !== 'text')
  if (unknownField) {
    throw new AppError(400, 'INVALID_COMMENT_FIELD', `The field "${unknownField}" cannot be changed.`)
  }

  if (typeof body.text !== 'string') {
    throw new AppError(400, 'INVALID_COMMENT_INPUT', 'Comment text must be text.')
  }

  const text = body.text.trim()
  if (!text || text.length > MAX_COMMENT_LENGTH) {
    throw new AppError(
      400,
      'INVALID_COMMENT_INPUT',
      `Comment text must be between 1 and ${MAX_COMMENT_LENGTH} characters.`,
    )
  }

  return { text }
}

function validateCommentQuery(query) {
  const unknownField = Object.keys(query).find((field) => !COMMENT_QUERY_FIELDS.includes(field))
  if (unknownField) {
    throw new AppError(400, 'INVALID_COMMENT_FILTER', `The field "${unknownField}" is not supported.`)
  }

  function parseInteger(field, fallback, maximum) {
    const raw = query[field]
    if (raw === undefined) {
      return fallback
    }

    const value = Number(raw)
    if (!Number.isInteger(value) || value < 1 || value > maximum) {
      throw new AppError(400, 'INVALID_COMMENT_FILTER', `${field} must be between 1 and ${maximum}.`)
    }
    return value
  }

  return {
    page: parseInteger('page', 1, 1000000),
    limit: parseInteger('limit', 50, 100),
  }
}

module.exports = {
  MAX_COMMENT_LENGTH,
  validateCommentInput,
  validateCommentQuery,
  validateIssueId,
}
