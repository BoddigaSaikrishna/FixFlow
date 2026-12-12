const AppError = require('../lib/AppError')

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function requireAllowedOrigin(allowedOrigins) {
  const originSet = new Set(allowedOrigins)

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      return next()
    }

    const origin = req.get('origin')

    if (!origin || !originSet.has(origin)) {
      return next(
        new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.'),
      )
    }

    return next()
  }
}

module.exports = requireAllowedOrigin
