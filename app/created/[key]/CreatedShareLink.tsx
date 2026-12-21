'use client'

import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'

export default function CreatedShareLink({
  baseUrl,
}: {
  baseUrl: string
}) {
  const [shareUrl, setShareUrl] = useState(baseUrl)
  const [ready, setReady] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setShareUrl(`${baseUrl}${window.location.hash}`)
    setReady(true)
    return () => {
      if (copyTimer.current !== null) clearTimeout(copyTimer.current)
    }
  }, [baseUrl])

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(shareUrl)
    } catch {
      setError('Unable to copy. Select the link manually.')
      return
    }
    setError('')
    setCopied(true)
    if (copyTimer.current !== null) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <div className="qr" data-ready={ready}>
        <QRCodeSVG value={shareUrl} size={160} />
      </div>
      <div className="share-url">
        <span className="share-url-text" title={shareUrl}>{shareUrl}</span>
        <button
          className={`icon-button${copied ? ' copied' : ''}`}
          type="button"
          onClick={copyUrl}
          disabled={!ready}
          aria-label={copied ? 'Copied' : 'Copy link'}
          title={copied ? 'Copied' : 'Copy link'}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </>
  )
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 5.5V3.5C10.5 2.67 9.83 2 9 2H3.5C2.67 2 2 2.67 2 3.5V9c0 .83.67 1.5 1.5 1.5h2" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5 6.2 11.7 13 4.9" />
    </svg>
  )
}
