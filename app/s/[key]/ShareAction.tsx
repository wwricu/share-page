'use client'

import { useEffect, useRef, useState } from 'react'
import { notFound } from 'next/navigation'
import { formatSize } from '@/format'
import { decryptFile, decryptText } from '@/crypto'
import { parseShareRead, type ShareRead } from './share-read'

const MISSING_KEY_ERROR = 'Missing decryption key — copy the full link including #.'

function formatTime(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat('sv-SE', {
    dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23', timeZone,
  }).format(new Date(`${value}Z`))
}

function saveBlob(data: Blob, filename: string | null) {
  const href = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = filename ?? 'download'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

export default function ShareAction({ action, timeZone }: { action: string, timeZone: string }) {
  const [share, setShare] = useState<ShareRead | null>()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'read' | 'file' | null>(null)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const [expired, setExpired] = useState(false)
  const [missing, setMissing] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requested = useRef(false)

  function linkKey(): string {
    return window.location.hash.slice(1)
  }

  async function decryptContent(cipher: string, isEncrypted: boolean): Promise<string | null> {
    if (!isEncrypted) return cipher
    const key = linkKey()
    if (!key) {
      setError(MISSING_KEY_ERROR)
      return null
    }
    try {
      return await decryptText(key, cipher)
    } catch {
      setError('Failed to decrypt. Check that you copied the full link including #.')
      return null
    }
  }

  async function read(password?: string) {
    if (busy !== null) return
    setBusy('read')
    setError('')
    try {
      const res = await fetch(action, {
        method: 'POST',
        headers: password ? { 'x-share-password': password } : undefined,
      }).catch(() => null)
      if (res === null) {
        setError('Network error. Please try again.')
        return
      }
      if (res.status === 404) {
        setMissing(true)
        return
      }
      if (res.status === 401) {
        setShare(null)
        if (password) setError('Wrong password')
        return
      }
      if (!res.ok) {
        setError(`Request failed (${res.status})`)
        return
      }
      const payload = parseShareRead(await res.json().catch(() => null))
      if (payload === null) {
        setError('Unexpected response from the server.')
        return
      }
      setShare(payload)
      if (payload.text !== null) {
        const plain = await decryptContent(payload.text, payload.encrypted)
        if (plain !== null) setText(plain)
      }
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    if (requested.current) return
    requested.current = true
    read().then()
  }, [])

  useEffect(() => {
    if (share) {
      document.title = share.filename ?? 'Shared text'
    }
  }, [share])

  useEffect(() => {
    if (!share || share.expire_time === null) {
      setExpired(false)
      return
    }
    const deadline = new Date(`${share.expire_time}Z`).getTime()
    const check = () => setExpired(deadline <= Date.now())
    check()
    const timer = setInterval(check, 60_000)
    return () => clearInterval(timer)
  }, [share])

  useEffect(() => () => {
    if (copyTimer.current !== null) clearTimeout(copyTimer.current)
  }, [])

  async function downloadFile() {
    if (busy || !share || share.url === null) return
    const {url, encrypted, filename} = share
    if (!encrypted) {
      window.location.assign(url)
      return
    }
    const key = linkKey()
    if (!key) {
      setError(MISSING_KEY_ERROR)
      return
    }
    setBusy('file')
    setError('')
    try {
      const res = await fetch(url)
      if (!res.ok) {
        setError(res.status === 403 || res.status === 404
          ? 'This download link has expired. Reload the page.'
          : `Download failed (${res.status})`)
        return
      }
      try {
        saveBlob(await decryptFile(key, res), filename)
      } catch {
        setError('Failed to decrypt the file. Check that you copied the full link including #.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (copyTimer.current !== null) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Unable to copy. Select the text manually.')
    }
  }

  if (missing) notFound()

  if (share === undefined) {
    return (
      <div className="share-action">
        {error ? <p className="error">{error}</p> : <p className="notice">Loading...</p>}
      </div>
    )
  }

  if (share === null) {
    return (
      <div className="share-action">
        <input
          type="password"
          value={password}
          maxLength={64}
          placeholder="Password"
          aria-label="Password"
          autoFocus
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') read(password).then()
          }}
        />
        <button className="primary" onClick={() => read(password).then()} disabled={busy !== null || !password}>
          {busy === 'read' ? 'Loading...' : 'Open'}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    )
  }

  return (
    <div className="share-action">
      <div className="share-meta">
        <span>
          {share.expire_time === null ? 'Never expires' : `Expires at ${formatTime(share.expire_time, timeZone)}${timeZone === 'UTC' ? ' UTC' : ''}`}
        </span>
        {share.encrypted && <span>End-to-end encrypted</span>}
      </div>
      {share.filename !== null && (
        <div className="file-info">
          <div className="filename">{share.filename}</div>
          {share.size !== null && <div className="size">{formatSize(share.size)}</div>}
        </div>
      )}
      {expired ? (
        <p className="notice">This link has expired</p>
      ) : share.filename === null && share.text === null ? (
        <p className="notice">This text has been deleted</p>
      ) : (
        <>
          {share.url !== null && (
            <button className="primary" onClick={downloadFile} disabled={busy !== null}>
              {busy === 'file' ? 'Loading...' : 'Download file'}
            </button>
          )}
          {text && (
            <section className="text-section">
              <pre className="text-body">{text}</pre>
              <button className="ghost" onClick={copyText}>{copied ? 'Copied' : 'Copy text'}</button>
              {share.delete_on_read && (
                <p className="notice">You won't be able to view this again after leaving this page.</p>
              )}
            </section>
          )}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
