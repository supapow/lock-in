import { useEffect, useRef, useState } from 'react'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { getLockinScreenFn, setLockinStatusFn } from '#/server/lockins'
import { LockOverlay } from '#/components/lockin/lock-overlay'
import type { LockInView } from '#/components/lockin/types'

export const Route = createFileRoute('/lock/$id')({
  validateSearch: (search: Record<string, unknown>): { preview: boolean } => ({
    preview: search.preview === true || search.preview === '1' || search.preview === 'true',
  }),
  loader: async ({ params }) => {
    try {
      return await getLockinScreenFn({ data: { id: params.id } })
    } catch {
      throw redirect({ to: '/app' })
    }
  },
  component: LockScreen,
})

function LockScreen() {
  const { lock, settings } = Route.useLoaderData()
  const { preview } = Route.useSearch()
  const router = useRouter()
  const setStatus = useServerFn(setLockinStatusFn)
  const [busy, setBusy] = useState(false)
  const fired = useRef(false)

  useEffect(() => {
    if (preview || fired.current) return
    fired.current = true
    void setStatus({ data: { id: lock.id, action: 'fire' } }).catch(() => {})
  }, [lock.id, preview, setStatus])

  async function finish(action: 'dismiss' | 'snooze', minutes?: number) {
    setBusy(true)
    try {
      if (!preview) {
        await setStatus({ data: { id: lock.id, action, minutes } })
      }
      await router.invalidate()
      await router.navigate({ to: '/app' })
    } finally {
      setBusy(false)
    }
  }

  const view: LockInView = {
    id: lock.id,
    kind: lock.kind,
    title: lock.title,
    body: lock.body,
    joinUrl: lock.joinUrl,
    fireAt: new Date(lock.fireAt),
    startsAt: lock.startsAt ? new Date(lock.startsAt) : null,
    endsAt: lock.endsAt ? new Date(lock.endsAt) : null,
    status: lock.status,
    source: lock.source,
  }

  return (
    <LockOverlay
      lock={view}
      soundEnabled={preview ? false : settings.sound}
      demo={preview}
      busy={busy}
      onDismiss={() => void finish('dismiss')}
      onSnooze={(minutes) => void finish('snooze', minutes)}
    />
  )
}
