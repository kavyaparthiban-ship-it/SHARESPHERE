const TOKEN_KEY = 'sharesphere_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export async function api(path, options = {}) {
  const { method = 'GET', body, form, headers = {}, ...rest } = options
  const token = getToken()
  const config = {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...rest,
  }
  if (form) config.body = form
  else if (body !== undefined) {
    config.body = JSON.stringify(body)
    config.headers['Content-Type'] = 'application/json'
  }
  let response
  try {
    response = await fetch(`/api${path}`, config)
  } catch {
    throw new Error('Cannot reach the server. Please check your connection and try again.')
  }
  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error(`Request failed (${response.status}).`)
  }
  if (!response.ok || payload.success === false) {
    const err = new Error(payload.error || 'Something went wrong. Please try again.')
    err.status = response.status
    throw err
  }
  return payload
}

export function formatDate(value, withTime = true) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  })
}

export function isUrgent(value) {
  if (!value) return false
  return new Date(value).getTime() - Date.now() < 24 * 3600 * 1000
}

export function demoLabel(item) {
  return item?.is_demo ? 'Demo listing' : null
}
