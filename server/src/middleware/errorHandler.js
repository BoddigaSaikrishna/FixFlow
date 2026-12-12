function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  let status = error.status || error.statusCode || 500
  let code = error.code || 'INTERNAL_ERROR'
  let message = error.message || 'An unexpected error occurred.'

  if (error.code === 11000) {
    status = 409
    code = 'EMAIL_ALREADY_REGISTERED'
    message = 'An account with this email already exists.'
  } else if (error.name === 'ValidationError' || error.name === 'CastError') {
    status = 400
    code = 'INVALID_INPUT'
    message = 'The request contains invalid data.'
  } else if (error.name === 'ForbiddenError') {
    status = 403
    code = 'CSRF_INVALID'
    message = 'The request security token is missing or invalid.'
  }

  if (status >= 500) {
    console.error(error)
    code = 'INTERNAL_ERROR'
    message = 'An unexpected error occurred.'
  }

  return res.status(status).json({ error: { code, message } })
}

module.exports = errorHandler
