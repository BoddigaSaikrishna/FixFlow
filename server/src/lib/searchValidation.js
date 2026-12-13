const AppError = require('./AppError')

function validateSearchQuery(query) {
  const unexpected = Object.keys(query).find((field) => field !== 'q')
  if (unexpected) {
    throw new AppError(400, 'INVALID_SEARCH', `The field "${unexpected}" is not supported.`)
  }

  const value = query.q === undefined ? '' : query.q
  if (typeof value !== 'string' || value.length > 100) {
    throw new AppError(400, 'INVALID_SEARCH', 'Search text must be 100 characters or fewer.')
  }

  const search = value.trim()
  if (search.length > 0 && search.length < 2) {
    throw new AppError(400, 'INVALID_SEARCH', 'Enter at least 2 characters to search.')
  }
  return search
}

module.exports = { validateSearchQuery }
