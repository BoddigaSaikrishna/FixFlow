const AppError = require('./AppError')

const USER_ROLES = Object.freeze(['Admin', 'Reporter', 'Technician'])
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateUserInput(body, { allowRole = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_INPUT', 'A JSON object is required.')
  }

  if (!allowRole && Object.prototype.hasOwnProperty.call(body, 'role')) {
    throw new AppError(400, 'ROLE_NOT_ALLOWED', 'Public registration cannot choose a role.')
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (name.length < 2 || name.length > 100) {
    throw new AppError(400, 'INVALID_NAME', 'Name must be between 2 and 100 characters.')
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new AppError(400, 'INVALID_EMAIL', 'Enter a valid email address.')
  }

  const passwordLength = Buffer.byteLength(password, 'utf8')
  if (passwordLength < 8 || passwordLength > 72) {
    throw new AppError(
      400,
      'INVALID_PASSWORD',
      'Password must be between 8 and 72 UTF-8 bytes.',
    )
  }

  const user = { name, email, password }

  if (allowRole) {
    if (!USER_ROLES.includes(body.role)) {
      throw new AppError(400, 'INVALID_ROLE', 'Choose a supported user role.')
    }

    user.role = body.role
  }

  return user
}

function validateLoginInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_INPUT', 'A JSON object is required.')
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new AppError(400, 'INVALID_EMAIL', 'Enter a valid email address.')
  }

  const passwordLength = Buffer.byteLength(password, 'utf8')
  if (passwordLength < 8 || passwordLength > 72) {
    throw new AppError(
      400,
      'INVALID_PASSWORD',
      'Password must be between 8 and 72 UTF-8 bytes.',
    )
  }

  return { email, password }
}

module.exports = { USER_ROLES, validateLoginInput, validateUserInput }
