function getAuthConfig(env = process.env) {
  const jwtSecret = env.JWT_SECRET
  const csrfSecret = env.CSRF_SECRET

  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32 || jwtSecret.startsWith('replace-')) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 bytes.')
  }

  if (!csrfSecret || Buffer.byteLength(csrfSecret) < 32 || csrfSecret.startsWith('replace-')) {
    throw new Error('CSRF_SECRET must be set to a random value of at least 32 bytes.')
  }

  if (jwtSecret === csrfSecret) {
    throw new Error('JWT_SECRET and CSRF_SECRET must be different values.')
  }

  const jwtTtlSeconds = Number(env.JWT_TTL_SECONDS || 1800)

  if (!Number.isInteger(jwtTtlSeconds) || jwtTtlSeconds < 300 || jwtTtlSeconds > 86400) {
    throw new Error('JWT_TTL_SECONDS must be an integer between 300 and 86400.')
  }

  const clientOrigins = (env.CLIENT_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5174')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (clientOrigins.length === 0) {
    throw new Error('CLIENT_ORIGINS must contain at least one allowed frontend origin.')
  }

  return {
    jwtSecret,
    csrfSecret,
    jwtTtlSeconds,
    jwtCookieMaxAgeMs: jwtTtlSeconds * 1000,
    csrfSessionMaxAgeMs: 86400000,
    clientOrigins,
    cookieSecure: env.NODE_ENV !== 'development',
    nodeEnv: env.NODE_ENV || 'development',
  }
}

module.exports = { getAuthConfig }
