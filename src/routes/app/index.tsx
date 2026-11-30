import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  Check,
  Clock3,
  Pause,
  Play,
  RefreshCw,
  Zap,
} from 'lucide-react'
import { CreateLockInForm } from '#/components/lockin/create-form'
import { ProviderMark } from '#/components/lockin/connect-calendar'
import { RecentList, UpcomingList } from '#/components/lockin/upcoming-list'
import { Button, Card, Kicker, LinkButton, StatusPill } from '#/components/ui'
import { updateSettingsFn } from '#/server/lockins'
import { syncAllFeedsFn } from '#/server/calendar'
import { useNow } from '#/lib/browser'
import { kindInfo } from '#/lib/lockin'
import { countdown, formatClock, formatDateTime, formatDay } from '#/lib/time'
import type { LockInRow } from '#/components/lockin/types'

export const Route = createFileRoute('/app/')({ component: Dashboard })

function PauseControl({ settings }: { settings: { pausedUntil: Date | string | null; timezone: string } }) {
  const router = useRouter()
  const update = useServerFn(updateSettingsFn)
  const [busy, setBusy] = useState(false)
  const now = new Date()
  const pausedUntil = settings.pausedUntil ? new Date(settings.pausedUntil) : null
  const paused = Boolean(pausedUntil && pausedUntil.getTime() > now.getTime())

  async function set(until: Date | null) {
    setBusy(true)
    try {
      await update({ data: { pausedUntil: until ? until.toISOString() : null } })
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  function untilTomorrow() {
    const date = new Date()
    date.setDate(date.getDate() + 1)
    date.setHours(9, 0, 0, 0)
    return date
  }

  if (paused && pausedUntil) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone="amber">
          <Pause className="size-3" />
          Paused until {formatDateTime(pausedUntil, settings.timezone)}
        </StatusPill>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void set(null)} className="gap-1.5">
          <Play className="size-3" /> Resume
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="label-mono mr-1 text-dim">Pause</span>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void set(new Date(Date.now() + 15 * 60_000))}>
        15m
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void set(new Date(Date.now() + 60 * 60_000))}>
        1h
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void set(untilTomorrow())}>
        until 9
      </Button>
    </div>
  )
}

function NextUp({
  row,
  timezone,
}: {
  row: LockInRow | null
  timezone: string
}) {
  const now = useNow(1000)
  if (!row) {
    return (
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-0 dot-grid opacity-[0.06]" />
        <div className="relative">
          <Kicker>Next lock in</Kicker>
          <h2 className="mt-3 max-w-xl font-display text-4xl leading-[0.9] sm:text-5xl">
            Nothing is coming for you.
            <br />
            <span className="text-acid">Yet.</span>
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-7 text-muted">
            Put something on the calendar — a meeting, a timer, a message to future-you — and this
            space becomes the countdown to your next takeover.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <a
              href="#new"
              className="inline-flex h-10 items-center gap-2 bg-acid px-4 text-sm font-semibold text-black hover:bg-acid-deep"
            >
              Schedule one <ArrowRight className="size-4" />
            </a>
            <Link
              to="/app/calendar"
              className="inline-flex h-10 items-center gap-2 border border-line-strong px-4 text-sm text-cream hover:border-acid/60"
            >
              Import a calendar
            </Link>
          </div>
        </div>
      </Card>
    )
  }

  const info = kindInfo(row.kind)
  const fireAt = new Date(row.fireAt)
  const startsAt = row.kind === 'meeting' && row.startsAt ? new Date(row.startsAt) : null
  const remaining = fireAt.getTime() - now.getTime()
  const due = remaining <= 0

  return (
    <Card className="relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-1 tape" />
      <div className="relative p-6 sm:p-8">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Kicker>Next lock in</Kicker>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusPill tone={due ? 'signal' : 'acid'}>
                {due ? <span className="size-1.5 rounded-full bg-signal animate-blink" /> : null}
                {info.label}
              </StatusPill>
              {row.source === 'calendar' ? <StatusPill>Calendar</StatusPill> : null}
              {row.status === 'snoozed' ? <StatusPill tone="amber">Snoozed</StatusPill> : null}
            </div>
            <h2 className="mt-4 max-w-2xl font-display text-[clamp(2.4rem,6vw,4.8rem)] leading-[0.88]">
              {row.title}
            </h2>
            <div className="mt-3 text-sm text-muted">
              {formatDay(fireAt, timezone)} · {formatClock(startsAt ?? fireAt, timezone)}
              {startsAt && startsAt.getTime() > now.getTime() ? (
                <span className="text-cream/70"> · starts in {countdown(startsAt.getTime() - now.getTime())}</span>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="label-mono text-dim">{due ? 'Due now' : 'Takeover in'}</div>
            <div className="mt-1 font-display text-[clamp(2.6rem,7vw,5rem)] leading-none tabular-nums text-acid">
              {due ? '00:00' : countdown(remaining)}
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap gap-2">
          {row.kind === 'meeting' && row.joinUrl ? (
            <LinkButton href={row.joinUrl} target="_blank" size="md" className="gap-2">
              Join the call <ArrowUpRight className="size-4" />
            </LinkButton>
          ) : null}
          <Link
            to="/lock/$id"
            params={{ id: row.id }}
            search={{ preview: true }}
            className="inline-flex h-10 items-center gap-2 border border-line-strong px-4 text-sm text-cream transition-colors hover:border-acid/60 hover:bg-surface-2"
          >
            <Zap className="size-4" /> Preview takeover
          </Link>
        </div>

        {row.body ? (
          <div className="mt-6 border-l-2 border-acid/60 bg-ink/40 px-4 py-3 text-sm leading-6 text-cream/70">
            {row.body.length > 240 ? `${row.body.slice(0, 240).trimEnd()}…` : row.body}
          </div>
        ) : null}
      </div>
    </Card>
  )
}

function CalendarStrip({
  feeds,
}: {
  feeds: Array<{ id: string; name: string; color: string; lastError: string | null }>
}) {
  const router = useRouter()
  const sync = useServerFn(syncAllFeedsFn)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function runSync() {
    setBusy(true)
    setMessage(null)
    try {
      const results = await sync()
      const errors = results.filter((result) => 'error' in result)
      setMessage(
        errors.length
          ? `${errors.length} feed${errors.length === 1 ? '' : 's'} failed: ${errors[0].error}`
          : 'Calendars synced.',
      )
      await router.invalidate()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sync failed.')
    } finally {
      setBusy(false)
    }
  }

  if (!feeds.length) {
    return (
      <Card className="p-5">
        <div className="flex items-start gap-4">
          <div className="grid size-10 shrink-0 place-items-center border border-line text-acid">
            <CalendarDays className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium">Your calendar is not connected.</div>
            <p className="mt-1 text-xs leading-6 text-muted">
              Paste a read-only iCal URL once. Meetings and video links show up automatically,
              with your lead time baked in.
            </p>
            <Link
              to="/app/calendar"
              search={{ connect: 'google' }}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-acid hover:text-acid-deep"
            >
              <ProviderMark provider="google" className="size-3" />
              Add Google Calendar <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="size-4 text-acid" />
          <span className="text-sm font-medium">Calendar</span>
          <span className="label-mono text-dim">{feeds.length} feeds</span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/app/calendar" className="text-xs text-muted hover:text-cream">
            Manage
          </Link>
          <Button size="sm" variant="outline" onClick={() => void runSync()} disabled={busy} className="gap-1.5">
            <RefreshCw className={`size-3.5 ${busy ? 'animate-spin' : ''}`} />
            {busy ? 'Syncing' : 'Sync'}
          </Button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {feeds.map((feed) => (
          <span
            key={feed.id}
            className="inline-flex items-center gap-2 border border-line bg-ink px-2.5 py-1.5 text-xs text-cream/70"
          >
            <span className="size-2" style={{ background: feed.color }} />
            {feed.name}
            {feed.lastError ? <span className="text-signal">!</span> : <Check className="size-3 text-acid" />}
          </span>
        ))}
      </div>
      {message ? <p className="mt-3 text-xs leading-5 text-muted">{message}</p> : null}
    </Card>
  )
}

function Dashboard() {
  const data = Route.useRouteContext()
  const now = useNow(30_000)
  const { viewer, settings } = data
  const upcoming = data.upcoming as LockInRow[]
  const recent = data.recent as LockInRow[]

  const next =
    upcoming
      .filter((row) => ['scheduled', 'snoozed'].includes(row.status))
      .filter((row) => new Date(row.fireAt).getTime() > now.getTime() - 60 * 60_000)
      .sort((a, b) => new Date(a.fireAt).getTime() - new Date(b.fireAt).getTime())[0] ?? null

  const firstName = viewer.name?.split(' ')[0]
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: settings.timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <Kicker>{dateLabel}</Kicker>
          <h1 className="mt-2 font-display text-4xl leading-none sm:text-5xl">
            {firstName ? `Lock in, ${firstName}.` : 'Lock in.'}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {upcoming.length
              ? `${upcoming.length} thing${upcoming.length === 1 ? '' : 's'} on the board.`
              : 'Nothing on the board. Suspicious.'}
          </p>
        </div>
        <PauseControl settings={settings} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-6">
          <NextUp row={next} timezone={settings.timezone} />

          <section>
            <div className="mb-3 flex min-w-0 items-end justify-between gap-3">
              <div>
                <Kicker>On the board</Kicker>
                <h2 className="mt-1 font-display text-2xl leading-none">Upcoming</h2>
              </div>
              <span className="label-mono text-dim">{upcoming.length} scheduled</span>
            </div>
            <UpcomingList items={upcoming} timezone={settings.timezone} />
          </section>

          <CalendarStrip feeds={data.feeds} />

          <section className="border border-line bg-surface/60 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Kicker>Last 24 hours</Kicker>
                <h2 className="mt-1 text-sm font-medium">Dismissed takeovers</h2>
              </div>
              <Clock3 className="size-4 text-dim" />
            </div>
            <div className="mt-3">
              <RecentList items={recent} timezone={settings.timezone} />
            </div>
          </section>
        </div>

        <div id="new" className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <CreateLockInForm compact />
          <Card className="p-5">
            <Kicker>How a takeover fires</Kicker>
            <ol className="mt-3 space-y-3 text-xs leading-6 text-muted">
              <li className="flex gap-3">
                <span className="font-mono text-acid">01</span>
                Keep this tab open, or install Lock in! to your dock or home screen.
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-acid">02</span>
                At the due second, everything blurs and the takeover takes the window.
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-acid">03</span>
                Join, snooze, or hold the dismiss button. Then get back to work.
              </li>
            </ol>
            <div className="mt-4 border-t border-line pt-4">
              <Link
                to="/app/settings"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-acid hover:text-acid-deep"
              >
                Sound, notifications and Siri <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
