const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export function buildEvalUrl(path: string): string {
  return `${BASE}${path}`
}

export async function evalFetchJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(buildEvalUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`)
  }
  const json = await res.json()
  return (json.data ?? json) as T
}
