import { useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { addFeedFn, deleteFeedFn, syncFeedFn } from '#/server/calendar'
import { useNow } from '#/lib/browser'
import { formatDateTime } from '#/lib/time'
import { Button, Card, Field, Input, Kicker, StatusPill } from '#/components/ui'

export const Route = createFileRoute('/app/calendar')({ component: CalendarPage })

function CalendarPage() {
  const data = Route.useRouteContext()
  const router = useRouter()
  const add = useServerFn(addFeedFn)
  const syncOne = useServerFn(syncFeedFn)
  const remove = useServerFn(deleteFeedFn)
  const now = useNow(30_000)

  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const imported = data.upcoming.filter((row) => row.source === 'calendar')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy('add')
    setError(null)
    setNotice(null)
    try {
      await add({ data: { name, url } })
      setName('')
      setUrl('')
      setNotice('Calendar connected and synced.')
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add that calendar.')
    } finally {
      setBusy(null)
    }
  }

  async function sync(id: string) {
    setBusy(id)
    setError(null)
    setNotice(null)
    try {
      const result = await syncOne({ data: { id } })
      setNotice(`Synced ${result.added} meeting${result.added === 1 ? '' : 's'}.`)
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sync failed.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
      <Kicker>Calendar</Kicker>
      <h1 className="mt-2 font-display text-4xl leading-none sm:text-5xl">Feed the machine.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Lock in! reads a published iCal feed. No OAuth, no write access, no inbox. Meetings,
        recurring standups and video links become takeovers with your lead time applied.
      </p>

      {error ? (
        <div className="mt-5 flex items-start gap-2 border border-signal/40 bg-signal/10 px-4 py-3 text-sm text-signal">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="mt-5 flex items-start gap-2 border border-acid/40 bg-acid/10 px-4 py-3 text-sm text-acid">
          <Check className="mt-0.5 size-4 shrink-0" />
          {notice}
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-start">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-2xl leading-none">Connect a feed</h2>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="Name">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Work"
                maxLength={80}
                required
              />
            </Field>
            <Field
              label="Secret iCal address"
              hint="Starts with https:// and usually ends in .ics. Treat it like a password."
            >
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                type="url"
                required
              />
            </Field>
            <Button type="submit" disabled={busy === 'add'} className="w-full gap-2">
              {busy === 'add' ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              {busy === 'add' ? 'Checking the feed…' : 'Connect and sync'}
            </Button>
          </form>

          <div className="mt-6 border-t border-line pt-5">
            <div className="label-mono text-dim">Where to find it</div>
            <ol className="mt-3 space-y-3 text-xs leading-5 text-muted">
              <li>
                <span className="font-mono text-acid">Google</span> — Calendar settings → the
                calendar → “Secret address in iCal format”.
              </li>
              <li>
                <span className="font-mono text-acid">Outlook</span> — Settings → Calendar →
                Shared calendars → “Publish a calendar” → copy the ICS link.
              </li>
              <li>
                <span className="font-mono text-acid">iCloud</span> — Calendar → Share calendar →
                Public calendar → copy the webcal link and change it to https.
              </li>
            </ol>
          </div>
        </Card>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Kicker>Connected</Kicker>
              <h2 className="mt-1 font-display text-2xl leading-none">
                {data.feeds.length} feed{data.feeds.length === 1 ? '' : 's'}
              </h2>
            </div>
            <StatusPill tone={imported.length ? 'acid' : 'muted'}>
              {imported.length} imported upcoming
            </StatusPill>
          </div>

          {data.feeds.length === 0 ? (
            <div className="border border-dashed border-line p-8 text-center">
              <CalendarDays className="mx-auto size-6 text-dim" />
              <p className="mt-3 text-sm">No calendar yet.</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                Your first feed takes about thirty seconds.
              </p>
            </div>
          ) : null}

          <ul className="space-y-3">
            {data.feeds.map((feed) => (
              <li key={feed.id} className="border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 shrink-0" style={{ background: feed.color }} />
                      <span className="truncate text-sm font-medium">{feed.name}</span>
                    </div>
                    <div className="mt-1 text-[11px] leading-5 text-dim">
                      {feed.lastSyncedAt
                        ? `Synced ${formatDateTime(new Date(feed.lastSyncedAt), data.settings.timezone, now)}`
                        : 'Never synced'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy === feed.id}
                      onClick={() => void sync(feed.id)}
                      aria-label={`Sync ${feed.name}`}
                    >
                      <RefreshCw className={`size-3.5 ${busy === feed.id ? 'animate-spin' : ''}`} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${feed.name}`}
                      onClick={async () => {
                        if (!window.confirm(`Disconnect “${feed.name}” and its future meetings?`)) return
                        setBusy(feed.id)
                        try {
                          await remove({ data: { id: feed.id } })
                          await router.invalidate()
                        } finally {
                          setBusy(null)
                        }
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                {feed.lastError ? (
                  <div className="mt-3 flex items-start gap-2 border border-signal/30 bg-signal/10 px-2.5 py-2 text-[11px] leading-5 text-signal">
                    <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                    {feed.lastError}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="border border-line bg-surface/60 p-4">
            <div className="label-mono text-dim">What gets imported</div>
            <ul className="mt-2 space-y-2 text-xs leading-5 text-muted">
              {[
                'Next 45 days, all-day events skipped',
                'Recurring events expanded (daily, weekly, monthly)',
                'Zoom, Meet, Teams, Webex and 60+ links detected',
                'Cancelled events removed on the next sync',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-acid" />
                  {item}
                </li>
              ))}
            </ul>
            <a
              href="/app#new"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-acid hover:text-acid-deep"
            >
              Add a one-off lock in <ArrowRight className="size-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
