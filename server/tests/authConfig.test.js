const assert = require('node:assert/strict')
const { test } = require('node:test')
const { getAuthConfig } = require('../src/config/authConfig')

function configFor(nodeEnv) {
  return getAuthConfig({
    JWT_SECRET: 'jwt-secret-with-more-than-thirty-two-bytes',
    CSRF_SECRET: 'different-csrf-secret-over-thirty-two-bytes',
    JWT_TTL_SECONDS: '1800',
    CLIENT_ORIGINS: 'http://localhost:5173',
    NODE_ENV: nodeEnv,
  })
}

test('auth cookies are Secure unless the server explicitly runs in development', () => {
  assert.equal(configFor('production').cookieSecure, true)
  assert.equal(configFor('test').cookieSecure, true)
  assert.equal(configFor(undefined).cookieSecure, true)
  assert.equal(configFor('development').cookieSecure, false)
})
