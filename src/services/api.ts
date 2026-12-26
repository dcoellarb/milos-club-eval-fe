import { config } from '@/config'

// ── Types ────────────────────────────────────────────────────────────

type GetValidTokenFn = () => Promise<string | null>
type ClearAuthFn = () => void

let getValidToken: GetValidTokenFn = async () => null
let clearAuth: ClearAuthFn = () => {}

/**
 * Called once from AuthProvider to inject the token getter and clearAuth.
 * Avoids circular dependency between the API client and auth context.
 */
export function initApiClient(
  tokenGetter: GetValidTokenFn,
  authClearer: ClearAuthFn,
): void {
  getValidToken = tokenGetter
  clearAuth = authClearer
}

// ── Refresh mutex ────────────────────────────────────────────────────

let refreshPromise: Promise<string | null> | null = null

async function getTokenWithMutex(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  refreshPromise = getValidToken()
  try {
    return await refreshPromise
  } finally {
    refreshPromise = null
  }
}

// ── URL builder ──────────────────────────────────────────────────────

function getApiUrl(path: string): string {
  if (import.meta.env.DEV) {
    // In local dev, use relative paths so Vite proxy handles them
    return `${config.api.evalPrefix}${path}`
  }
  return `${config.apiBaseUrl}${config.api.evalPrefix}${path}`
}

// ── Core fetch wrapper ───────────────────────────────────────────────

interface ApiRequestOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>
}

export async function evalFetch(
  path: string,
  options: ApiRequestOptions = {},
): Promise<Response> {
  const url = getApiUrl(path)

  const token = await getTokenWithMutex()
  if (!token) {
    clearAuth()
    throw new ApiError(401, 'Not authenticated')
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...options.headers,
  }

  const response = await fetch(url, { ...options, headers })

  // Handle 401 — attempt one token refresh and retry
  if (response.status === 401) {
    const newToken = await getTokenWithMutex()
    if (!newToken) {
      clearAuth()
      throw new ApiError(401, 'Session expired. Please log in again.')
    }

    headers.Authorization = `Bearer ${newToken}`
    const retryResponse = await fetch(url, { ...options, headers })

    if (retryResponse.status === 401) {
      clearAuth()
      throw new ApiError(401, 'Session expired. Please log in again.')
    }

    return retryResponse
  }

  return response
}

// ── Convenience methods ──────────────────────────────────────────────

export async function evalGet<T>(path: string): Promise<T> {
  const response = await evalFetch(path)
  if (!response.ok) {
    throw await parseApiError(response)
  }
  const json = await response.json()
  return json.data as T
}

export async function evalPost<T>(path: string, body?: unknown): Promise<T> {
  const response = await evalFetch(path, {
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) {
    throw await parseApiError(response)
  }
  const json = await response.json()
  return json.data as T
}

export async function evalPut<T>(path: string, body: unknown): Promise<T> {
  const response = await evalFetch(path, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw await parseApiError(response)
  }
  const json = await response.json()
  return json.data as T
}

export async function evalDelete<T>(path: string): Promise<T> {
  const response = await evalFetch(path, { method: 'DELETE' })
  if (!response.ok) {
    throw await parseApiError(response)
  }
  const json = await response.json()
  return json.data as T
}

// ── Error handling ───────────────────────────────────────────────────

export class ApiError extends Error {
  status: number
  body: string
  details?: Record<string, unknown>

  constructor(
    status: number,
    body: string,
    details?: Record<string, unknown>,
  ) {
    super(`API error ${status}: ${body}`)
    this.name = 'ApiError'
    this.status = status
    this.body = body
    this.details = details
  }
}

async function parseApiError(response: Response): Promise<ApiError> {
  try {
    const json = await response.json()
    return new ApiError(
      response.status,
      json.message || response.statusText,
      json.details,
    )
  } catch {
    return new ApiError(response.status, response.statusText)
  }
}
