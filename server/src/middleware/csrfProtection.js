const crypto = require('node:crypto')
const { doubleCsrf } = require('csrf-csrf')

const CSRF_SESSION_COOKIE = 'fixflow_csrf_session'

function createCsrfProtection(config) {
  const csrf = doubleCsrf({
    getSecret: () => config.csrfSecret,
    getSessionIdentifier: (req) =>
      req.csrfSessionIdentifier || req.cookies[CSRF_SESSION_COOKIE] || req.ip,
    cookieName: 'fixflow_csrf',
    cookieOptions: {
      httpOnly: true,
      sameSite: config.cookieSecure ? 'none' : 'lax',
      secure: config.cookieSecure,
      path: '/',
      maxAge: config.csrfSessionMaxAgeMs,
    },
    getCsrfTokenFromRequest: (req) => req.get('x-csrf-token'),
    ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
  })

  function issueToken(req, res, { rotate = false } = {}) {
    let sessionId = req.cookies[CSRF_SESSION_COOKIE]

    if (!sessionId || rotate) {
      sessionId = crypto.randomUUID()
      res.cookie(CSRF_SESSION_COOKIE, sessionId, {
        httpOnly: true,
        sameSite: config.cookieSecure ? 'none' : 'lax',
        secure: config.cookieSecure,
        path: '/',
        maxAge: config.csrfSessionMaxAgeMs,
      })
    }

    req.csrfSessionIdentifier = sessionId
    return csrf.generateCsrfToken(req, res)
  }

  return {
    protect: csrf.doubleCsrfProtection,
    issueToken,
  }
}

function attachCsrfSession(req, _res, next) {
  req.csrfSessionIdentifier = req.cookies[CSRF_SESSION_COOKIE]
  next()
}

module.exports = { attachCsrfSession, createCsrfProtection }
