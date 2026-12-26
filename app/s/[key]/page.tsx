import type { Metadata } from 'next'
import { headers } from 'next/headers'
import ShareAction from './ShareAction'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Share',
}

const TIME_ZONES = new Set(Intl.supportedValuesOf('timeZone'))

export default async function SharePage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const requested = (await headers()).get('x-vercel-ip-timezone')
  const timeZone = requested && TIME_ZONES.has(requested) ? requested : Intl.DateTimeFormat().resolvedOptions().timeZone

  return (
    <main>
      <div className="card">
        <ShareAction action={`/api/share/${encodeURIComponent(key)}`} timeZone={timeZone} />
      </div>
    </main>
  )
}
