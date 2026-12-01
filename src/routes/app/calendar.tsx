import { useEffect, useState } from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { deleteFeedFn, syncAllFeedsFn, syncFeedFn } from '#/server/calendar'
import { useNow } from '#/lib/browser'
import { formatDateTime } from '#/lib/time'
import { Button, Card, Kicker, StatusPill } from '#/components/ui'
import {
  ConnectCalendarButton,
  ConnectCalendarModal,
  ProviderMark,
  type CalendarProvider,
} from '#/components/lockin/connect-calendar'

export const Route = createFileRoute('/app/calendar')({
  validateSearch: (search: Record<string, unknown>): { connect?: CalendarProvider } => {
    const value = search.connect
    return value === 'google' || value === 'outlook' || value === 'icloud'
      ? { connect: value }
      : {}
  },
  component: CalendarPage,
})

function CalendarPage() {
  const data = Route.useRouteContext()
  const { connect } = Route.useSearch()
  const router = useRouter()
  const navigate = useNavigate()
  const syncOne = useServerFn(syncFeedFn)
  const syncAll = useServerFn(syncAllFeedsFn)
  const remove = useServerFn(deleteFeedFn)
  const now = useNow(30_000)

  const [provider, setProvider] = useState<CalendarProvider | null>(connect ?? null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (connect) setProvider(connect)
  }, [connect])

  const imported = data.upcoming.filter((row) => row.source === 'calendar')

  async function closeModal() {
    setProvider(null)
    if (connect) {
      await navigate({ to: '/app/calendar', search: {}, replace: true })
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

  async function syncEverything() {
    setBusy('all')
    setError(null)
    setNotice(null)
    try {
      const results = await syncAll()
      const errors = results.filter((result) => 'error' in result)
      setNotice(
        errors.length
          ? `${errors.length} calendar${errors.length === 1 ? '' : 's'} failed to sync.`
          : 'All calendars synced.',
      )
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
        Connect the calendar you already use. The button opens the exact Google setting; paste the
        read-only link once. No write access, no inbox. Meetings, recurring standups and video
        links become takeovers with your lead time applied.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <ConnectCalendarButton provider="google" onOpen={setProvider} />
        <ConnectCalendarButton provider="outlook" onOpen={setProvider} variant="outline" />
        <ConnectCalendarButton provider="icloud" onOpen={setProvider} variant="outline" />
      </div>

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

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Kicker>Connected</Kicker>
              <h2 className="mt-1 font-display text-2xl leading-none">
                {data.feeds.length} calendar{data.feeds.length === 1 ? '' : 's'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <StatusPill tone={imported.length ? 'acid' : 'muted'}>
                {imported.length} imported
              </StatusPill>
              {data.feeds.length ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === 'all'}
                  onClick={() => void syncEverything()}
                  className="gap-1.5"
                >
                  <RefreshCw className={`size-3.5 ${busy === 'all' ? 'animate-spin' : ''}`} />
                  Sync all
                </Button>
              ) : null}
            </div>
          </div>

          {data.feeds.length === 0 ? (
            <div className="mt-5 border border-dashed border-line bg-ink/40 px-5 py-10 text-center">
              <CalendarDays className="mx-auto size-7 text-dim" />
              <p className="mt-3 text-sm font-medium">No calendar connected.</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
                Start with Google. The button walks you to the one setting Google hides, then you
                paste a link once.
              </p>
              <ConnectCalendarButton
                provider="google"
                onOpen={setProvider}
                className="mt-5"
              />
            </div>
          ) : null}

          <ul className="mt-4 divide-y divide-line border-y border-line">
            {data.feeds.map((feed) => (
              <li key={feed.id} className="py-4">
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

          {data.feeds.length ? (
            <p className="mt-4 text-[11px] leading-5 text-dim">
              Feeds are re-read when you sync. Snoozing a meeting in the app is preserved across
              syncs. Removing a calendar deletes its future imported meetings, not your history.
            </p>
          ) : null}
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <Kicker>What gets imported</Kicker>
            <ul className="mt-3 space-y-2.5 text-xs leading-5 text-muted">
              {[
                'Next 45 days, all-day events skipped',
                'Recurring events expanded (daily, weekly, monthly)',
                'Zoom, Meet, Teams, Webex and 60+ links detected',
                'Cancelled events removed on the next sync',
                'Read-only: nothing is ever written back',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-acid" />
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <Kicker>Another calendar</Kicker>
            <h3 className="mt-1 text-sm font-medium">Outlook, iCloud or a raw iCal link</h3>
            <p className="mt-2 text-xs leading-5 text-muted">
              Same flow, different settings page. The app parses the feed the same way and keeps
              the join links.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {(['outlook', 'icloud'] as CalendarProvider[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setProvider(key)}
                  className="flex items-center justify-between gap-2 border border-line bg-ink px-3 py-2.5 text-left text-sm text-cream/80 transition-colors hover:border-acid/50 hover:text-cream"
                >
                  <span className="inline-flex items-center gap-2">
                    <ProviderMark provider={key} />
                    {key === 'outlook' ? 'Outlook Calendar' : 'iCloud Calendar'}
                  </span>
                  <Plus className="size-3.5 text-muted" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setProvider('google')}
                className="flex items-center justify-between gap-2 border border-line bg-ink px-3 py-2.5 text-left text-sm text-cream/80 transition-colors hover:border-acid/50 hover:text-cream"
              >
                <span className="inline-flex items-center gap-2">
                  <Link2 className="size-4" />
                  Paste an iCal link
                </span>
                <ArrowRight className="size-3.5 text-muted" />
              </button>
            </div>
          </Card>
        </div>
      </div>

      {provider ? (
        <ConnectCalendarModal provider={provider} onClose={() => void closeModal()} />
      ) : null}
    </div>
  )
}
