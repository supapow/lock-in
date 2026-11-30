import { useEffect, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Loader2,
  LockKeyhole,
  X,
} from 'lucide-react'
import { addFeedFn } from '#/server/calendar'
import { Button, Field, Input } from '#/components/ui'
import { cn } from '#/lib/utils'

export type CalendarProvider = 'google' | 'outlook' | 'icloud'

interface ProviderConfig {
  name: string
  short: string
  defaultName: string
  openUrl: string
  openLabel: string
  placeholder: string
  steps: string[]
  note?: string
}

const PROVIDERS: Record<CalendarProvider, ProviderConfig> = {
  google: {
    name: 'Google Calendar',
    short: 'Google',
    defaultName: 'Google Calendar',
    openUrl: 'https://calendar.google.com/calendar/u/0/r/settings',
    openLabel: 'Open Google Calendar settings',
    placeholder: 'https://calendar.google.com/calendar/ical/.../basic.ics',
    steps: [
      'Open Google Calendar settings.',
      'Pick the calendar in the left sidebar under “Settings for my calendars”.',
      'Scroll to “Secret address in iCal format” and copy the whole link.',
    ],
    note: 'Google calls it “secret” because anyone with the link can read that calendar. Treat it like a password.',
  },
  outlook: {
    name: 'Outlook Calendar',
    short: 'Outlook',
    defaultName: 'Outlook',
    openUrl: 'https://outlook.live.com/calendar/0/options/calendar/SharedCalendars',
    openLabel: 'Open Outlook calendar settings',
    placeholder: 'https://outlook.live.com/owa/calendar/.../calendar.ics',
    steps: [
      'Open Outlook calendar settings.',
      'Under “Publish a calendar”, pick the calendar and “Can view all details”.',
      'Copy the ICS link it generates.',
    ],
  },
  icloud: {
    name: 'iCloud Calendar',
    short: 'iCloud',
    defaultName: 'iCloud',
    openUrl: 'https://www.icloud.com/calendar/',
    openLabel: 'Open iCloud Calendar',
    placeholder: 'https://pXX-caldav.icloud.com/published/2/...',
    steps: [
      'Open iCloud Calendar and click the share icon next to the calendar.',
      'Turn on “Public Calendar” and copy the link.',
      'Change webcal:// at the start to https:// before pasting it here.',
    ],
    note: 'A public iCloud calendar exposes event details to anyone with the link.',
  },
}

function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('size-4', className)} aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.3 5.3C41.4 35.2 44 30 44 24c0-1.3-.1-2.3-.4-3.5z"
      />
    </svg>
  )
}

export function ProviderMark({ provider, className }: { provider: CalendarProvider; className?: string }) {
  if (provider === 'google') return <GoogleGlyph className={className} />
  return <CalendarDays className={cn('size-4', className)} />
}

export function ConnectCalendarModal({
  provider: initialProvider,
  onClose,
}: {
  provider: CalendarProvider
  onClose: () => void
}) {
  const router = useRouter()
  const add = useServerFn(addFeedFn)
  const [provider, setProvider] = useState<CalendarProvider>(initialProvider)
  const [name, setName] = useState(PROVIDERS[initialProvider].defaultName)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const config = PROVIDERS[provider]

  useEffect(() => {
    setProvider(initialProvider)
    setName(PROVIDERS[initialProvider].defaultName)
    setUrl('')
    setError(null)
  }, [initialProvider])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  function changeProvider(next: CalendarProvider) {
    setProvider(next)
    setName(PROVIDERS[next].defaultName)
    setUrl('')
    setError(null)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await add({ data: { name: name.trim() || config.defaultName, url: url.trim() } })
      await router.invalidate()
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not read that calendar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] overflow-y-auto bg-ink/85 p-4 backdrop-blur-xl sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`Add ${config.name}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="mx-auto my-6 w-full max-w-xl border border-line bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center border border-line bg-ink">
              <ProviderMark provider={provider} className="size-5" />
            </span>
            <div>
              <div className="label-mono text-muted">Connect a calendar</div>
              <h2 className="font-display text-2xl leading-none">{config.name}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center text-muted transition-colors hover:bg-surface-2 hover:text-cream"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex border-b border-line">
          {(Object.keys(PROVIDERS) as CalendarProvider[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => changeProvider(key)}
              className={cn(
                'flex-1 border-b-2 px-3 py-3 text-xs font-medium transition-colors',
                provider === key
                  ? 'border-acid text-cream'
                  : 'border-transparent text-muted hover:text-cream',
              )}
            >
              {PROVIDERS[key].short}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-3 border border-line bg-ink px-4 py-3">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-acid" />
            <p className="text-xs leading-5 text-muted">
              Read-only. Lock in! never writes to your calendar and never sees your inbox. You can
              delete the feed here at any time.
            </p>
          </div>

          <ol className="mt-5 space-y-3">
            {config.steps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-cream/80">
                <span className="font-mono text-xs text-acid">0{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <a
            href={config.openUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 border border-line-strong px-4 text-sm font-semibold text-cream transition-colors hover:border-acid/60 hover:bg-surface-2"
          >
            {config.openLabel}
            <ArrowUpRight className="size-4" />
          </a>

          <form onSubmit={submit} className="mt-5 space-y-4 border-t border-line pt-5">
            <Field label="Name">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                required
              />
            </Field>
            <Field
              label="Paste the address"
              hint={
                config.note ??
                'It starts with https:// and usually ends in .ics. Treat it like a password.'
              }
            >
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder={config.placeholder}
                type="url"
                required
                autoFocus
              />
            </Field>
            {error ? (
              <div className="border border-signal/40 bg-signal/10 px-3 py-2 text-xs leading-5 text-signal">
                {error}
              </div>
            ) : null}
            <Button type="submit" disabled={busy} size="lg" className="w-full gap-2">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              {busy ? 'Checking the feed…' : 'Connect calendar'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}

export function ConnectCalendarButton({
  provider = 'google',
  onOpen,
  variant = 'acid',
  className,
}: {
  provider?: CalendarProvider
  onOpen: (provider: CalendarProvider) => void
  variant?: 'acid' | 'outline'
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(provider)}
      className={cn(
        'inline-flex h-12 items-center justify-center gap-2.5 rounded-xs px-5 text-sm font-semibold transition-colors',
        variant === 'acid'
          ? 'bg-acid text-black hover:bg-acid-deep'
          : 'border border-line-strong text-cream hover:border-acid/60 hover:bg-surface-2',
        className,
      )}
    >
      <ProviderMark provider={provider} />
      Add {PROVIDERS[provider].name}
    </button>
  )
}
