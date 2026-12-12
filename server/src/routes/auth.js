const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const express = require('express')
const jwt = require('jsonwebtoken')
const AppError = require('../lib/AppError')
const { toPublicUser } = require('../lib/userSerialization')
const { validateLoginInput, validateUserInput } = require('../lib/userValidation')
const { AUTH_COOKIE, createAuthenticate } = require('../middleware/authenticate')

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 12)

function createAuthRouter({ UserModel, config, csrf }) {
  const router = express.Router()
  const authenticate = createAuthenticate({ UserModel, config })
  const authCookieOptions = {
    httpOnly: true,
    sameSite: config.cookieSecure ? 'none' : 'lax',
    secure: config.cookieSecure,
    path: '/',
  }

  function setAuthCookie(res, user) {
    const token = jwt.sign(
      { sub: String(user._id || user.id) },
      config.jwtSecret,
      {
        expiresIn: config.jwtTtlSeconds,
        issuer: 'fixflow',
        audience: 'fixflow-api',
      },
    )

    res.cookie(AUTH_COOKIE, token, {
      ...authCookieOptions,
      maxAge: config.jwtCookieMaxAgeMs,
    })
  }

  async function createUser({ name, email, password, role }) {
    const existing = await UserModel.findOne({ email })

    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
    }

    const passwordHash = await bcrypt.hash(password, 12)

    return UserModel.create({
      name,
      email,
      password: passwordHash,
      role,
    })
  }

  async function createSessionResponse(req, res, user, status = 200) {
    setAuthCookie(res, user)
    const csrfToken = csrf.issueToken(req, res, { rotate: true })
    return res.status(status).json({ user: toPublicUser(user), csrfToken })
  }

  router.get('/csrf', (req, res) => {
    const csrfToken = csrf.issueToken(req, res)
    res.json({ csrfToken })
  })

  router.post('/register', csrf.protect, async (req, res) => {
    const { name, email, password } = validateUserInput(req.body)
    const user = await createUser({ name, email, password, role: 'Reporter' })
    return createSessionResponse(req, res, user, 201)
  })

  router.post('/login', csrf.protect, async (req, res) => {
    const { email, password } = validateLoginInput(req.body)
    const user = await UserModel.findOne({ email }).select('+password')
    const passwordMatches = await bcrypt.compare(
      password,
      user?.password || DUMMY_PASSWORD_HASH,
    )

    if (!user || !passwordMatches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
    }

    return createSessionResponse(req, res, user)
  })

  router.post('/logout', csrf.protect, (req, res) => {
    res.clearCookie(AUTH_COOKIE, authCookieOptions)
    const csrfToken = csrf.issueToken(req, res, { rotate: true })
    res.json({ message: 'Signed out successfully.', csrfToken })
  })

  router.get('/me', authenticate, (req, res) => {
    res.json({ user: req.user })
  })

  return router
}

module.exports = createAuthRouter
