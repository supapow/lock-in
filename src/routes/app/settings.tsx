import { useEffect, useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  Bell,
  BellRing,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Mic,
  RefreshCw,
  Smartphone,
  Trash2,
  Volume2,
} from 'lucide-react'
import { updateSettingsFn } from '#/server/lockins'
import { syncAllFeedsFn } from '#/server/calendar'
import { createTokenFn, listTokensFn, revokeTokenFn } from '#/server/tokens'
import { askNotifications, useNow } from '#/lib/browser'
import UserMenu from '#/integrations/clerk/header-user'
import { formatDateTime, timeZoneLabel } from '#/lib/time'
import {
  Button,
  Field,
  Input,
  Kicker,
  Select,
  StatusPill,
  Toggle,
} from '#/components/ui'

export const Route = createFileRoute('/app/settings')({
  loader: async () => {
    const tokens = await listTokensFn()
    return { tokens }
  },
  component: SettingsPage,
})

const LEADS = [0, 1, 2, 5, 10, 15, 30]

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="border border-line bg-surface">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="font-display text-2xl leading-none">{title}</h2>
        <p className="mt-1.5 max-w-2xl text-xs leading-5 text-muted">{description}</p>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}

function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="gap-1.5"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1600)
        } catch {
          // Clipboard can be unavailable.
        }
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? 'Copied' : label}
    </Button>
  )
}

function SettingsPage() {
  const { tokens } = Route.useLoaderData()
  const data = Route.useRouteContext()
  const router = useRouter()
  const update = useServerFn(updateSettingsFn)
  const syncAll = useServerFn(syncAllFeedsFn)
  const createToken = useServerFn(createTokenFn)
  const revoke = useServerFn(revokeTokenFn)
  const now = useNow(30_000)

  const [settings, setSettings] = useState(data.settings)
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default')
  const [tokenLabel, setTokenLabel] = useState('Siri')
  const [rawToken, setRawToken] = useState<string | null>(null)
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    setOrigin(window.location.origin)
    if (!('Notification' in window)) setPermission('unsupported')
    else setPermission(Notification.permission)
  }, [])

  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const paused = settings.pausedUntil && new Date(settings.pausedUntil).getTime() > now.getTime()

  async function patch(patchValue: Record<string, unknown>, key: string) {
    setSaving(key)
    setError(null)
    try {
      const next = await update({ data: patchValue })
      setSettings(next)
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save that.')
    } finally {
      setSaving(null)
    }
  }

  async function changeLead(value: number) {
    await patch({ leadMinutes: value }, 'lead')
    if (data.feeds.length) {
      await syncAll().catch(() => {})
      await router.invalidate()
    }
  }

  async function enableNotifications() {
    const result = await askNotifications()
    setPermission(result)
    if (result === 'granted') {
      new Notification('Lock in!', {
        body: 'Notifications are on. If the tab is hidden, this is how I get you.',
        icon: '/icons/icon-192.png',
      })
    }
  }

  async function makeToken() {
    setSaving('token')
    setError(null)
    try {
      const created = await createToken({ data: { label: tokenLabel || 'Siri' } })
      setRawToken(created.token)
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create a token.')
    } finally {
      setSaving(null)
    }
  }

  const apiBase = origin || 'https://your-lock-in.vercel.app'
  const curl = rawToken
    ? `curl -X POST ${apiBase}/api/lockin \\
  -H "Authorization: Bearer ${rawToken}" \\
  -H "content-type: application/json" \\
  -d '{"at":"14","kind":"reminder","title":"Lock in"}'`
    : `curl -X POST ${apiBase}/api/lockin \\
  -H "Authorization: Bearer lk_your_token" \\
  -H "content-type: application/json" \\
  -d '{"at":"14","kind":"reminder","title":"Lock in"}'`

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
      <Kicker>Settings</Kicker>
      <h1 className="mt-2 font-display text-4xl leading-none sm:text-5xl">Tune the takeover.</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
        Everything here is per account. Changes to lead time re-sync your calendar so imported
        meetings move with it.
      </p>
      {error ? (
        <div className="mt-5 border border-signal/40 bg-signal/10 px-4 py-3 text-sm text-signal">
          {error}
        </div>
      ) : null}

      <div className="mt-8 space-y-6">
        <Section
          title="Alerts"
          description="How loud, how early and how easy to postpone. The takeover itself is not optional."
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <Field
              label="Calendar lead time"
              hint="Meetings from a connected calendar fire this many minutes before they start."
            >
              <Select
                value={settings.leadMinutes}
                onChange={(event) => void changeLead(Number(event.target.value))}
                disabled={saving === 'lead'}
              >
                {LEADS.map((lead) => (
                  <option key={lead} value={lead}>
                    {lead === 0 ? 'At the start' : `${lead} minute${lead === 1 ? '' : 's'} before`}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="flex items-center justify-between gap-4 border border-line bg-ink px-4 py-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Volume2 className="size-4 text-acid" /> Alarm sound
                </div>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Two-tone chirp, repeated. Starts after your first click so browsers allow it.
                </p>
              </div>
              <Toggle
                checked={settings.sound}
                label="Alarm sound"
                onChange={(value) => {
                  setSettings({ ...settings, sound: value })
                  void patch({ sound: value }, 'sound')
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-4 border border-line bg-ink px-4 py-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <BellRing className="size-4 text-acid" /> Notifications
                </div>
                <p className="mt-1 text-xs leading-5 text-muted">
                  Used when this tab is hidden. Permission is controlled by your browser.
                </p>
              </div>
              {permission === 'granted' ? (
                <StatusPill tone="acid">
                  <Check className="size-3" /> On
                </StatusPill>
              ) : permission === 'unsupported' ? (
                <StatusPill tone="signal">Unsupported</StatusPill>
              ) : (
                <Button size="sm" variant="outline" onClick={() => void enableNotifications()}>
                  Enable
                </Button>
              )}
            </div>

            <div className="border border-line bg-ink px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Bell className="size-4 text-acid" /> Pause
              </div>
              {paused && settings.pausedUntil ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusPill tone="amber">
                    Paused until {formatDateTime(new Date(settings.pausedUntil), settings.timezone)}
                  </StatusPill>
                  <Button size="sm" variant="ghost" onClick={() => void patch({ pausedUntil: null }, 'pause')}>
                    Resume
                  </Button>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void patch({ pausedUntil: new Date(Date.now() + 15 * 60_000).toISOString() }, 'pause')}
                  >
                    15 min
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void patch({ pausedUntil: new Date(Date.now() + 60 * 60_000).toISOString() }, 'pause')}
                  >
                    1 hour
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <div>
              <div className="label-mono text-dim">Time zone</div>
              <div className="mt-1 text-sm">
                {settings.timezone} <span className="text-muted">({timeZoneLabel(settings.timezone)})</span>
              </div>
            </div>
            {settings.timezone !== deviceZone ? (
              <Button size="sm" variant="outline" onClick={() => void patch({ timezone: deviceZone }, 'tz')}>
                Use this device ({deviceZone})
              </Button>
            ) : (
              <StatusPill>Matches this device</StatusPill>
            )}
          </div>
        </Section>

        <Section
          title="Siri + Shortcuts"
          description="One personal token, one Shortcut, and “Hey Siri, lock me in at 14” works on Mac, iPhone and iPad."
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div>
              <div className="label-mono text-dim">Create a token</div>
              <div className="mt-2 flex gap-2">
                <Input
                  value={tokenLabel}
                  onChange={(event) => setTokenLabel(event.target.value)}
                  maxLength={60}
                  placeholder="Siri"
                />
                <Button onClick={() => void makeToken()} disabled={saving === 'token'} className="gap-2">
                  {saving === 'token' ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                  Create
                </Button>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted">
                The raw token is shown once. Store it in the Shortcut, not in a note.
              </p>

              {rawToken ? (
                <div className="mt-4 border border-acid/40 bg-acid/5 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="label-mono text-acid">New token</div>
                    <CopyButton value={rawToken} />
                  </div>
                  <code className="mt-2 block break-all font-mono text-xs leading-6 text-cream">
                    {rawToken}
                  </code>
                </div>
              ) : null}

              <ul className="mt-5 divide-y divide-line border-y border-line">
                {tokens.length === 0 ? (
                  <li className="py-3 text-xs text-muted">No tokens yet.</li>
                ) : null}
                {tokens.map((token) => (
                  <li key={token.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="text-sm">{token.label}</div>
                      <div className="font-mono text-[11px] text-dim">{token.prefix}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="hidden text-[11px] text-dim sm:inline">
                        {token.lastUsedAt
                          ? `used ${formatDateTime(new Date(token.lastUsedAt), settings.timezone)}`
                          : 'never used'}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Revoke ${token.label}`}
                        onClick={async () => {
                          if (!window.confirm(`Revoke “${token.label}”?`)) return
                          await revoke({ data: { id: token.id } })
                          await router.invalidate()
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <div>
                <div className="label-mono text-dim">Shortcut recipe</div>
                <ol className="mt-2 space-y-2 text-xs leading-5 text-muted">
                  <li>
                    <span className="font-mono text-acid">1.</span> Open Shortcuts → new shortcut.
                  </li>
                  <li>
                    <span className="font-mono text-acid">2.</span> Add “Ask for Input” (Text): “When should I lock in?”
                  </li>
                  <li>
                    <span className="font-mono text-acid">3.</span> Add “Get Contents of URL” → your
                    Lock in! URL, method GET, with <code>token</code>, <code>at</code> (the provided
                    input), <code>kind=reminder</code>.
                  </li>
                  <li>
                    <span className="font-mono text-acid">4.</span> Name it “Lock in”. Say “Hey Siri,
                    Lock in.”
                  </li>
                </ol>
              </div>
              <div className="border border-line bg-ink p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="label-mono flex items-center gap-2 text-muted">
                    <Mic className="size-3" /> API example
                  </div>
                  <CopyButton value={curl} />
                </div>
                <pre className="mt-2 overflow-x-auto font-mono text-[10px] leading-5 text-cream/75">
                  {curl}
                </pre>
              </div>
              <p className="text-[11px] leading-5 text-dim">
                Treat the token like a password. Anyone with it can add lock ins to your account.
                Revoke and create a new one if it leaks.
              </p>
            </div>
          </div>
        </Section>

        <Section
          title="Install"
          description="Install Lock in! so it opens full screen without browser chrome."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                title: 'Mac',
                body: 'Safari: File → Add to Dock. Chrome: the install icon in the address bar.',
              },
              {
                title: 'iPhone',
                body: 'Safari: Share → Add to Home Screen. Open it like an app.',
              },
              {
                title: 'iPad',
                body: 'Safari: Share → Add to Home Screen. Great on a stand.',
              },
            ].map((item) => (
              <div key={item.title} className="border border-line bg-ink p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Smartphone className="size-4 text-acid" /> {item.title}
                </div>
                <p className="mt-2 text-xs leading-5 text-muted">{item.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-5 text-dim">
            The web app cannot block Cmd-Tab or run while the tab is closed. Native shells are the
            next milestone; the API is ready for them.
          </p>
        </Section>

        <Section title="Account" description="Clerk handles the identity. Lock in! stores only your user id, email, name and avatar.">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium">{data.viewer.name ?? 'Signed in'}</div>
              <div className="text-xs text-muted">{data.viewer.email}</div>
              <div className="mt-1 font-mono text-[10px] text-dim">{data.viewer.id}</div>
            </div>
            <div className="flex items-center gap-3">
              <UserMenu />
            </div>
          </div>
        </Section>

        <div className="flex items-center justify-between gap-3 border border-line bg-surface/50 px-5 py-4">
          <p className="text-xs leading-5 text-muted">
            Need to move a calendar? Manage feeds on the Calendar page.
          </p>
          <Button size="sm" variant="outline" onClick={() => void router.navigate({ to: '/app/calendar' })} className="gap-2">
            <RefreshCw className="size-3.5" /> Calendars
          </Button>
        </div>
      </div>
    </div>
  )
}
