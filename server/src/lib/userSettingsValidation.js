const AppError = require('./AppError')

const PREFERENCE_FIELDS = ['assignments', 'statusChanges', 'comments']

function requireSettingsObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, 'INVALID_SETTINGS', 'A JSON object is required.')
  }
}

function rejectUnknownFields(value, allowedFields) {
  const unexpected = Object.keys(value).find((field) => !allowedFields.includes(field))
  if (unexpected) {
    throw new AppError(400, 'INVALID_SETTINGS', `The field "${unexpected}" cannot be changed here.`)
  }
}

function validateProfileInput(body) {
  requireSettingsObject(body)
  rejectUnknownFields(body, ['name'])
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (name.length < 2 || name.length > 100) {
    throw new AppError(400, 'INVALID_NAME', 'Name must be between 2 and 100 characters.')
  }
  return { name }
}

function validateNotificationPreferences(body) {
  requireSettingsObject(body)
  rejectUnknownFields(body, PREFERENCE_FIELDS)
  if (Object.keys(body).length !== PREFERENCE_FIELDS.length) {
    throw new AppError(400, 'INVALID_SETTINGS', 'Provide all notification preference values.')
  }
  for (const field of PREFERENCE_FIELDS) {
    if (typeof body[field] !== 'boolean') {
      throw new AppError(400, 'INVALID_SETTINGS', `${field} must be true or false.`)
    }
  }
  return Object.fromEntries(PREFERENCE_FIELDS.map((field) => [field, body[field]]))
}

module.exports = { validateNotificationPreferences, validateProfileInput }
