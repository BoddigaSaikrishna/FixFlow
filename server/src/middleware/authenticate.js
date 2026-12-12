const jwt = require('jsonwebtoken')
const AppError = require('../lib/AppError')
const { toPublicUser } = require('../lib/userSerialization')

const AUTH_COOKIE = 'fixflow_token'

function createAuthenticate({ UserModel, config }) {
  return async (req, _res, next) => {
    const token = req.cookies[AUTH_COOKIE]

    if (!token) {
      return next(new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.'))
    }

    let payload
    try {
      payload = jwt.verify(token, config.jwtSecret, {
        issuer: 'fixflow',
        audience: 'fixflow-api',
      })
    } catch {
      return next(new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or expired.'))
    }

    if (!payload || typeof payload.sub !== 'string') {
      return next(new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or expired.'))
    }

    try {
      const user = await UserModel.findById(payload.sub)

      if (!user) {
        return next(new AppError(401, 'INVALID_TOKEN', 'Your session is invalid or expired.'))
      }

      req.user = toPublicUser(user)
      return next()
    } catch (error) {
      return next(error)
    }
  }
}

module.exports = { AUTH_COOKIE, createAuthenticate }
