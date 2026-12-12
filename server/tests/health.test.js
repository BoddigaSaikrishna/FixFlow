const assert = require('node:assert/strict')
const http = require('node:http')
const { test } = require('node:test')
const { createApp } = require('../src/app')

const app = createApp({
  config: {
    jwtSecret: 'test-jwt-secret-that-is-long-enough-123456',
    csrfSecret: 'test-csrf-secret-that-is-long-enough-123456',
    jwtTtlSeconds: 1800,
    jwtCookieMaxAgeMs: 1800000,
    csrfSessionMaxAgeMs: 86400000,
    clientOrigins: ['http://localhost:5173'],
    cookieSecure: false,
  },
})

test('GET /api/health reports that the API is healthy', async () => {
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    const { port } = server.address()
    const response = await new Promise((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${port}/api/health`, (res) => {
          let body = ''
          res.setEncoding('utf8')
          res.on('data', (chunk) => {
            body += chunk
          })
          res.on('end', () => resolve({ statusCode: res.statusCode, body }))
        })
        .on('error', reject)
    })

    assert.equal(response.statusCode, 200)
    assert.deepEqual(JSON.parse(response.body), { status: 'ok' })
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})
