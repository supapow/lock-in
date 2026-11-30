import { useMemo, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { AlarmClock, CalendarDays, MessageSquare, Mic, Timer } from 'lucide-react'
import { createLockinFn } from '#/server/lockins'
import { Button, Field, Input, Textarea } from '#/components/ui'
import { LOCK_IN_KINDS, type LockInKind } from '#/lib/lockin'
import { cn } from '#/lib/utils'

const KIND_ICON = {
  meeting: CalendarDays,
  timer: Timer,
  text: MessageSquare,
  reminder: Mic,
} as const

const TIMER_PRESETS = [5, 10, 25, 50, 90]
const MINUTE_PRESETS = [10, 30, 60]

function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function CreateLockInForm({
  onCreated,
  compact = false,
}: {
  onCreated?: () => void
  compact?: boolean
}) {
  const router = useRouter()
  const create = useServerFn(createLockinFn)
  const [kind, setKind] = useState<LockInKind>('timer')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [joinUrl, setJoinUrl] = useState('')
  const [minutes, setMinutes] = useState(25)
  const [when, setWhen] = useState(() => toLocalInput(new Date(Date.now() + 15 * 60_000)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const isTimer = kind === 'timer'
  const active = useMemo(() => LOCK_IN_KINDS.find((entry) => entry.id === kind)!, [kind])

  function addMinutes(amount: number) {
    const base = when ? new Date(when) : new Date()
    setWhen(toLocalInput(new Date(base.getTime() + amount * 60_000)))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setDone(false)
    try {
      if (kind === 'text' && !body.trim()) throw new Error('Write the message future-you needs to see.')
      const payload = isTimer
        ? { kind, title: title || undefined, body: body || undefined, minutes }
        : {
            kind,
            title: title || undefined,
            body: body || undefined,
            joinUrl: kind === 'meeting' ? joinUrl || undefined : undefined,
            fireAt: new Date(when).toISOString(),
          }
      await create({ data: payload })
      setTitle('')
      setBody('')
      setJoinUrl('')
      setDone(true)
      await router.invalidate()
      onCreated?.()
      window.setTimeout(() => setDone(false), 2200)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not schedule that.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className={cn('min-w-0 border border-line bg-surface', compact ? 'p-5' : 'p-6')}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="label-mono text-muted">New lock in</div>
          <h2 className="mt-1 font-display text-2xl leading-none">Schedule a takeover</h2>
        </div>
        <span className="label-mono border border-line px-2 py-1 text-dim">{active.short}</span>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-1">
        {LOCK_IN_KINDS.map((entry) => {
          const Icon = KIND_ICON[entry.id]
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => setKind(entry.id)}
              className={cn(
                'flex flex-col items-center gap-1.5 border px-2 py-3 text-center transition-colors',
                kind === entry.id
                  ? 'border-acid bg-acid/10 text-acid'
                  : 'border-line text-muted hover:border-line-strong hover:text-cream',
              )}
            >
              <Icon className="size-4" />
              <span className="label-mono">{entry.label}</span>
            </button>
          )
        })}
      </div>

      <p className="mt-3 text-xs leading-5 text-muted">{active.blurb}</p>

      <div className="mt-5 space-y-4">
        <Field label={isTimer ? 'What are you working on?' : kind === 'meeting' ? 'Meeting name' : 'Title'}>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={160}
            placeholder={
              isTimer
                ? 'Write the first draft'
                : kind === 'meeting'
                  ? 'Sprint review'
                  : 'The thing you cannot miss'
            }
          />
        </Field>

        {kind === 'meeting' ? (
          <Field label="Join link" hint="Zoom, Meet, Teams or any URL. It appears on the takeover.">
            <Input
              value={joinUrl}
              onChange={(event) => setJoinUrl(event.target.value)}
              placeholder="https://meet.google.com/..."
              inputMode="url"
            />
          </Field>
        ) : null}

        {isTimer ? (
          <Field label="Length">
            <div className="flex flex-wrap gap-1.5">
              {TIMER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMinutes(preset)}
                  className={cn(
                    'h-8 border px-3 font-mono text-xs transition-colors',
                    minutes === preset
                      ? 'border-acid bg-acid text-black'
                      : 'border-line text-muted hover:border-line-strong hover:text-cream',
                  )}
                >
                  {preset}m
                </button>
              ))}
              <div className="flex h-8 items-center border border-line">
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={minutes}
                  onChange={(event) => setMinutes(Math.max(1, Number(event.target.value) || 1))}
                  className="h-full w-14 bg-transparent px-2 font-mono text-xs outline-none"
                  aria-label="Minutes"
                />
                <span className="pr-2 font-mono text-[10px] text-dim">MIN</span>
              </div>
            </div>
          </Field>
        ) : (
          <Field label={kind === 'meeting' ? 'Alert me at' : 'Show it at'}>
            <Input
              type="datetime-local"
              value={when}
              onChange={(event) => setWhen(event.target.value)}
              required
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MINUTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addMinutes(preset)}
                  className="h-7 border border-line px-2 font-mono text-[10px] text-muted transition-colors hover:border-line-strong hover:text-cream"
                >
                  +{preset}m
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const tomorrow = new Date()
                  tomorrow.setDate(tomorrow.getDate() + 1)
                  tomorrow.setHours(9, 0, 0, 0)
                  setWhen(toLocalInput(tomorrow))
                }}
                className="h-7 border border-line px-2 font-mono text-[10px] text-muted transition-colors hover:border-line-strong hover:text-cream"
              >
                Tomorrow 9:00
              </button>
            </div>
          </Field>
        )}

        <Field
          label={kind === 'text' ? 'The message' : 'Note (optional)'}
          hint={kind === 'text' ? 'This is the whole point. Keep it short and true.' : 'Shown under the title on the takeover.'}
        >
          <Textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={4000}
            rows={kind === 'text' ? 4 : 3}
            placeholder={
              kind === 'text'
                ? 'Close the tab. Write the thing you promised.'
                : 'Anything future-you should know.'
            }
          />
        </Field>
      </div>

      {error ? (
        <div className="mt-4 border border-signal/40 bg-signal/10 px-3 py-2 text-xs leading-5 text-signal">
          {error}
        </div>
      ) : null}

      <Button type="submit" disabled={busy} className="mt-5 w-full gap-2" size="lg">
        {busy ? (
          'Scheduling…'
        ) : done ? (
          'Locked in'
        ) : (
          <>
            <AlarmClock className="size-4" />
            Schedule lock in
          </>
        )}
      </Button>
      <p className="mt-2 text-center text-[11px] leading-5 text-dim">
        The takeover opens in this tab when it is due.
      </p>
    </form>
  )
}
