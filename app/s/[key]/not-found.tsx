import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Link unavailable',
}

export default function ShareNotFound() {
  return (
    <main>
      <div className="card unavailable-card">
        <div className="unavailable-icon" aria-hidden="true">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 17H7A5 5 0 0 1 7 7h2" />
            <path d="M15 7h2a5 5 0 0 1 4 8" />
            <path d="M8 12h4" />
            <path d="m2 2 20 20" />
          </svg>
        </div>
        <h1 className="unavailable-title">This link is no longer available</h1>
        <p className="unavailable-desc">
          The link may have expired or been deleted, or the address is incomplete. Ask the sender for a new link.
        </p>
        <Link className="ghost" href="/">Create a share</Link>
      </div>
    </main>
  )
}
