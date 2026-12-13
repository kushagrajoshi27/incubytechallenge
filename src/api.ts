import { useEffect, useState } from 'react'

const key = 'frontrow-session'
export const savedToken = () => sessionStorage.getItem(key)
export const saveToken = (token: string) => sessionStorage.setItem(key, token)
export const forgetToken = () => sessionStorage.removeItem(key)

export async function api<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const token = savedToken()
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  const response = await fetch('/api' + path, { method, headers, body: JSON.stringify(body), signal })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (response.status === 401 && token && token === savedToken()) {
    forgetToken()
    window.dispatchEvent(new Event('session-expired'))
  }
  if (!response.ok || data === null) throw new Error(data?.error || 'The server is unavailable. Please retry.')
  return data
}

export function useList<T>(path: string, version: number) {
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const request = new AbortController()
    setLoading(true)
    setError('')
    api<T[]>(path, 'GET', undefined, request.signal)
      .then(data => { if (!request.signal.aborted) setItems(data) })
      .catch(err => { if (!request.signal.aborted) setError(err.message) })
      .finally(() => { if (!request.signal.aborted) setLoading(false) })
    return () => request.abort()
  }, [path, version])
  return { items, loading, error }
}

export function useAction() {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function run(work: () => Promise<void>) {
    if (pending) return
    setPending(true)
    setError('')
    try { await work() }
    catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong. Please retry.') }
    finally { setPending(false) }
  }
  return { run, error, setError, pending }
}

export function useClock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}
