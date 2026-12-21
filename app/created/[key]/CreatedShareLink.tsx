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
      <div className="share-link">
        <span className="share-url" title={shareUrl}>{shareUrl}</span>
        <button className="copy" type="button" onClick={copyUrl} disabled={!ready}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </>
  )
}
