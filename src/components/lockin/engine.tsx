import { useEffect, useRef } from 'react'
import { useLocation, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { updateSettingsFn } from '#/server/lockins'
import { notify, unlockAudio, useNow } from '#/lib/browser'
import type { LockInRow } from './types'

interface EngineSettings {
  timezone: string
  sound: boolean
  pausedUntil: Date | string | null
}

/**
 * Watches the schedule while the app is open. At the due second it navigates to
 * the takeover route and (if the tab is hidden) fires a browser notification.
 * A 5s heartbeat plus an exact timeout keeps sleep/wake and clock drift honest.
 */
export function LockInEngine({
  settings,
  upcoming,
}: {
  settings: EngineSettings
  upcoming: LockInRow[]
}) {
  const router = useRouter()
  const pathname = useLocation({ select: (state) => state.pathname })
  const now = useNow(5000)
  const update = useServerFn(updateSettingsFn)
  const prompted = useRef<Set<string>>(new Set())
  const syncedZone = useRef(false)

  const pausedUntil = settings.pausedUntil ? new Date(settings.pausedUntil) : null
  const paused = Boolean(pausedUntil && pausedUntil.getTime() > now.getTime())

  useEffect(() => {
    if (syncedZone.current) return
    syncedZone.current = true
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (zone && settings.timezone === 'UTC' && zone !== 'UTC') {
      void update({ data: { timezone: zone } })
        .then(() => router.invalidate())
        .catch(() => {})
    }
  }, [router, settings.timezone, update])

  useEffect(() => {
    const unlock = () => {
      void unlockAudio()
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    if (paused) return
    if (pathname.startsWith('/lock/') || pathname === '/demo') return
    const due = upcoming.find((row) => {
      if (!['scheduled', 'snoozed', 'fired'].includes(row.status)) return false
      const at = new Date(row.fireAt).getTime()
      return at <= now.getTime() && at > now.getTime() - 2 * 60 * 60_000
    })
    if (!due) return
    const key = `${due.id}:${new Date(due.fireAt).getTime()}`
    if (prompted.current.has(key)) return
    prompted.current.add(key)
    if (document.hidden) {
      notify('Lock in!', due.title, due.id)
    }
    void router.navigate({ to: '/lock/$id', params: { id: due.id }, search: { preview: false } })
  }, [now, upcoming, paused, pathname, router])

  useEffect(() => {
    if (paused) return
    const next = upcoming
      .filter(
        (row) =>
          ['scheduled', 'snoozed'].includes(row.status) &&
          new Date(row.fireAt).getTime() > Date.now(),
      )
      .sort((a, b) => new Date(a.fireAt).getTime() - new Date(b.fireAt).getTime())[0]
    if (!next) return
    const delay = Math.min(
      Math.max(500, new Date(next.fireAt).getTime() - Date.now() + 300),
      2_147_000_000,
    )
    const id = window.setTimeout(() => {
      void router.invalidate()
    }, delay)
    return () => window.clearTimeout(id)
  }, [upcoming, paused, router])

  return null
}
