import { API_URL } from '@/env'

export interface ShareRead {
  filename: string | null
  size: number | null
  encrypted: boolean
  delete_on_read: boolean
  expire_time: string | null
  text: string | null
  url: string | null
}

const optional = (value: unknown, type: 'string' | 'number'): boolean => value === null || typeof value === type

export function parseShareRead(value: unknown): ShareRead | null {
  if (typeof value !== 'object' || value === null) return null
  const share = value as Record<string, unknown>
  if (!optional(share.filename, 'string') || !optional(share.size, 'number')) return null
  if (!optional(share.expire_time, 'string') || !optional(share.text, 'string') || !optional(share.url, 'string')) return null
  if (typeof share.encrypted !== 'boolean' || typeof share.delete_on_read !== 'boolean') return null
  return value as ShareRead
}

export async function fetchShareRead(key: string): Promise<ShareRead | 'locked' | null> {
  const res = await fetch(`${API_URL}/share/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
  })
  if (res.status === 401) return 'locked'
  if (!res.ok) return null
  return parseShareRead(await res.json().catch(() => null))
}
