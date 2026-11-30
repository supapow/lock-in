import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { AlarmClock, ArrowLeft, ArrowRight, MessageSquare, Users } from 'lucide-react'
import { LockOverlay } from '#/components/lockin/lock-overlay'
import type { LockInView } from '#/components/lockin/types'
import type { LockInKind } from '#/lib/lockin'

export const Route = createFileRoute('/demo')({ component: DemoPage })

const SAMPLES: Record<'meeting' | 'timer' | 'text', { kind: LockInKind; title: string; body: string; joinUrl: string | null }> = {
  meeting: {
    kind: 'meeting',
    title: 'Design review',
    body: 'Bring the demo, not the excuses.\n\nAgenda: the three screens that matter, then decisions.',
    joinUrl: 'https://meet.google.com/demo-lock-in',
  },
  timer: {
    kind: 'timer',
    title: 'Write the first draft',
    body: 'You asked for 25 minutes. They are gone. The draft is not going to write itself, and neither is this sentence.',
    joinUrl: null,
  },
  text: {
    kind: 'text',
    title: 'You said five more minutes.',
    body: 'That was forty minutes ago. Close the tab. Write the thing you promised.',
    joinUrl: null,
  },
}

function DemoPage() {
  const [open, setOpen] = useState(true)
  const [active, setActive] = useState<keyof typeof SAMPLES>('meeting')
  const [startsAt] = useState(() => new Date(Date.now() + 65_000))
  const sample = SAMPLES[active]
  const now = new Date()
  const lock: LockInView = {
    id: `demo-${active}`,
    kind: sample.kind,
    title: sample.title,
    body: sample.body,
    joinUrl: sample.joinUrl,
    fireAt: now,
    startsAt: sample.kind === 'meeting' ? startsAt : now,
    endsAt: null,
    status: 'scheduled',
    source: sample.kind === 'meeting' ? 'calendar' : 'manual',
  }

  if (open) {
    return (
      <LockOverlay
        lock={lock}
        demo
        soundEnabled={false}
        onDismiss={() => setOpen(false)}
      />
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center px-5 py-16">
      <Link to="/" className="mb-10 inline-flex items-center gap-2 text-sm text-muted hover:text-cream">
        <ArrowLeft className="size-4" /> Back to the site
      </Link>
      <div className="label-mono text-acid">Preview ended</div>
      <h1 className="mt-3 font-display text-5xl leading-none sm:text-6xl">
        That is what
        <br />
        the screen does.
      </h1>
      <p className="mt-4 max-w-lg text-sm leading-7 text-muted">
        In the real app the alarm plays, the screen stays awake, and the only way out is a held
        button or a snooze. Try the other modes:
      </p>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {(
          [
            { id: 'meeting', label: 'Meeting', icon: Users },
            { id: 'timer', label: 'Timer', icon: AlarmClock },
            { id: 'text', label: 'Message', icon: MessageSquare },
          ] as const
        ).map((mode) => {
          const Icon = mode.icon
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setActive(mode.id)
                setOpen(true)
              }}
              className="group border border-line bg-surface p-5 text-left transition-colors hover:border-acid/50"
            >
              <Icon className="size-4 text-acid" />
              <div className="mt-8 font-display text-2xl leading-none">{mode.label}</div>
              <div className="mt-2 inline-flex items-center gap-1 text-xs text-muted group-hover:text-cream">
                Run preview <ArrowRight className="size-3" />
              </div>
            </button>
          )
        })}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          to="/"
          className="inline-flex h-11 items-center gap-2 bg-acid px-5 text-sm font-semibold text-black hover:bg-acid-deep"
        >
          Get locked in <ArrowRight className="size-4" />
        </Link>
        <Link
          to="/app"
          className="inline-flex h-11 items-center gap-2 border border-line-strong px-5 text-sm text-cream hover:border-acid/60"
        >
          Open the dashboard
        </Link>
      </div>
    </div>
  )
}
