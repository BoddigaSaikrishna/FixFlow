const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const configuredApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

function resolveApiBaseUrl() {
  const apiUrl = new URL(configuredApiUrl, window.location.origin)

  if (
    LOCAL_HOSTS.has(apiUrl.hostname) &&
    LOCAL_HOSTS.has(window.location.hostname)
  ) {
    apiUrl.hostname = window.location.hostname
  }

  return apiUrl.toString().replace(/\/$/, '')
}

const apiBaseUrl = resolveApiBaseUrl()
let csrfToken = null
let csrfTokenRequest = null

class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function readResponse(response) {
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.message || `The request failed with status ${response.status}.`,
    )
  }

  if (payload?.csrfToken) {
    csrfToken = payload.csrfToken
  }

  return payload
}

export async function ensureCsrfToken() {
  if (csrfToken) {
    return csrfToken
  }

  if (!csrfTokenRequest) {
    csrfTokenRequest = fetch(`${apiBaseUrl}/auth/csrf`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then(readResponse)
      .then((payload) => {
        csrfToken = payload.csrfToken
        return csrfToken
      })
      .finally(() => {
        csrfTokenRequest = null
      })
  }

  return csrfTokenRequest
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const requestMethod = method.toUpperCase()
  const headers = new Headers({ Accept: 'application/json' })
  const hasBody = body !== undefined

  if (hasBody) {
    headers.set('Content-Type', 'application/json')
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(requestMethod)) {
    headers.set('X-CSRF-Token', await ensureCsrfToken())
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: requestMethod,
    credentials: 'include',
    headers,
    body: hasBody ? JSON.stringify(body) : undefined,
  })

  return readResponse(response)
}

export async function downloadFile(path, filename) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    credentials: 'include',
    headers: { Accept: 'text/csv' },
  })

  if (!response.ok) {
    await readResponse(response)
    throw new Error('The download could not be completed.')
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
