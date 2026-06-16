const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

let accessToken: string | null = localStorage.getItem('accessToken')
let refreshPromise: Promise<string> | null = null

export function setAccessToken(token: string) {
  accessToken = token
  localStorage.setItem('accessToken', token)
}

export function clearTokens() {
  accessToken = null
  localStorage.removeItem('accessToken')
  localStorage.removeItem('refreshToken')
}

async function doRefresh(): Promise<string> {
  const refreshToken = localStorage.getItem('refreshToken')
  if (!refreshToken) throw new Error('No refresh token')

  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  if (!res.ok) {
    clearTokens()
    window.location.href = '/auth'
    throw new Error('Session expired')
  }
  const data = await res.json()
  setAccessToken(data.accessToken)
  return data.accessToken
}

async function getValidToken(): Promise<string | null> {
  if (!accessToken) return null
  return accessToken
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getValidToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> ?? {}),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })

  if (res.status === 401 && token) {
    // Try refresh once
    if (!refreshPromise) {
      refreshPromise = doRefresh().finally(() => { refreshPromise = null })
    }
    const newToken = await refreshPromise
    headers['Authorization'] = `Bearer ${newToken}`
    const retryRes = await fetch(`${API_BASE}${path}`, { ...options, headers })
    if (!retryRes.ok) {
      const errText = await retryRes.text().catch(() => '')
      throw new ApiError(retryRes.status, errText || retryRes.statusText)
    }
    return retryRes.json() as Promise<T>
  }

  if (!res.ok) {
    let errMsg = res.statusText
    try {
      const errBody = await res.json()
      errMsg = errBody.message ?? errBody.error ?? errMsg
    } catch { /* ignore */ }
    throw new ApiError(res.status, errMsg)
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T
  }

  return res.json() as Promise<T>
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}
