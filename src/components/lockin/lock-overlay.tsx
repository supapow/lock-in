import { useEffect, useRef, useState } from 'react'
import {
  AlarmClock,
  ArrowUpRight,
  Clock3,
  Copy,
  Hand,
  Maximize2,
  MessageSquare,
  Mic,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { LogoMark } from '#/components/brand'
import { Button, LinkButton } from '#/components/ui'
import { kindInfo } from '#/lib/lockin'
import { countdown, formatClock } from '#/lib/time'
import { audioReady, startAlarm, unlockAudio, useFullscreen, useNow, useWakeLock } from '#/lib/browser'
import { cn } from '#/lib/utils'
import type { LockInView } from './types'

const KIND_ICON = {
  meeting: Clock3,
  timer: AlarmClock,
  text: MessageSquare,
  reminder: Mic,
} as const

function HoldToDismiss({ label, onDone }: { label: string; onDone: () => void }) {
  const [progress, setProgress] = useState(0)
  const timer = useRef<number | null>(null)

  function start() {
    if (timer.current) return
    const started = Date.now()
    timer.current = window.setInterval(() => {
      const value = Math.min(1, (Date.now() - started) / 1100)
      setProgress(value)
      if (value >= 1) {
        stop()
        onDone()
      }
    }, 30)
  }

  function stop(reset = true) {
    if (timer.current) {
      window.clearInterval(timer.current)
      timer.current = null
    }
    if (reset) setProgress(0)
  }

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current)
    },
    [],
  )

  return (
    <button
      type="button"
      onPointerDown={start}
      onPointerUp={() => stop()}
      onPointerLeave={() => stop()}
      onPointerCancel={() => stop()}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          start()
        }
      }}
      onKeyUp={() => stop()}
      className="relative h-12 w-full overflow-hidden rounded-xs border border-line-strong px-6 text-sm font-semibold text-cream transition-colors hover:border-acid/60 sm:w-auto"
    >
      <span
        className="absolute inset-y-0 left-0 bg-acid/25 transition-[width] duration-75"
        style={{ width: `${progress * 100}%` }}
      />
      <span className="relative inline-flex items-center gap-2">
        <Hand className="size-4" />
        {label}
      </span>
    </button>
  )
}

export function LockOverlay({
  lock,
  soundEnabled = true,
  demo = false,
  busy = false,
  onDismiss,
  onSnooze,
}: {
  lock: LockInView
  soundEnabled?: boolean
  demo?: boolean
  busy?: boolean
  onDismiss?: () => void
  onSnooze?: (minutes: number) => void
}) {
  const now = useNow(500)
  const fullscreen = useFullscreen()
  const [soundOn, setSoundOn] = useState(soundEnabled)
  const [canPlay, setCanPlay] = useState(false)
  const [copied, setCopied] = useState(false)
  const info = kindInfo(lock.kind)
  const Icon = KIND_ICON[lock.kind as keyof typeof KIND_ICON] ?? Mic

  useWakeLock(true)

  useEffect(() => {
    setCanPlay(audioReady())
    const onGesture = () => {
      void unlockAudio().then((ok) => setCanPlay(ok))
    }
    window.addEventListener('pointerdown', onGesture, { once: true })
    window.addEventListener('keydown', onGesture, { once: true })
    return () => {
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
    }
  }, [])

  useEffect(() => {
    if (!soundOn) return
    let stop = () => {}
    let cancelled = false
    void unlockAudio().then((ok) => {
      setCanPlay(ok)
      if (ok && !cancelled) stop = startAlarm()
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [soundOn])

  const startsIn = lock.startsAt ? lock.startsAt.getTime() - now.getTime() : null
  const isMeeting = lock.kind === 'meeting'
  const body = lock.body?.trim()
  const clock = formatClock(now, Intl.DateTimeFormat().resolvedOptions().timeZone)

  async function copyJoin() {
    if (!lock.joinUrl) return
    try {
      await navigator.clipboard.writeText(lock.joinUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard may be unavailable over http.
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-ink/88 backdrop-blur-3xl backdrop-saturate-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Lock in: ${lock.title}`}
    >
      <div className="pointer-events-none fixed inset-0 grid-lines opacity-40" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-[8vw] top-1/2 -translate-y-1/2 font-display text-[42vw] leading-none text-cream/[0.035]"
      >
        {clock.replace(':', '')}
      </div>
      <div className="fixed inset-x-0 top-0 h-2 tape" />
      {!demo ? (
        <div className="fixed inset-x-0 top-2 h-24 bg-gradient-to-b from-signal/20 to-transparent animate-alarm" />
      ) : null}

      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pb-6 pt-8 sm:px-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <LogoMark className="size-10" />
            <div>
              <div className="font-display text-xl leading-none">
                Lock in<span className="text-acid">!</span>
              </div>
              <div className="label-mono mt-1 text-muted">
                {demo ? 'Demo takeover' : 'Screen taken over'}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-2xl leading-none tabular-nums sm:text-3xl">{clock}</div>
            <div className="label-mono mt-1 text-muted">{fullscreen.active ? 'Full screen' : 'In this window'}</div>
          </div>
        </header>

        <main className="flex flex-1 items-center py-10 sm:py-14">
          <div className="w-full animate-rise">
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span className="label-mono inline-flex items-center gap-2 border border-acid/40 bg-acid/10 px-3 py-2 text-acid">
                <Icon className="size-3.5" />
                {info.short}
              </span>
              {demo ? (
                <span className="label-mono border border-line px-3 py-2 text-muted">Preview</span>
              ) : (
                <span className="label-mono inline-flex items-center gap-2 border border-signal/40 bg-signal/10 px-3 py-2 text-signal">
                  <span className="size-1.5 rounded-full bg-signal animate-blink" />
                  Live
                </span>
              )}
              {lock.source === 'calendar' ? (
                <span className="label-mono border border-line px-3 py-2 text-muted">From calendar</span>
              ) : null}
            </div>

            {lock.kind === 'timer' ? (
              <div className="font-display text-[clamp(3.6rem,12vw,10rem)] leading-[0.82] text-acid">
                Time&apos;s up.
              </div>
            ) : null}

            <h1
              className={cn(
                'font-display leading-[0.88] tracking-tight text-cream',
                lock.kind === 'timer'
                  ? 'mt-3 text-[clamp(2.4rem,7vw,5.8rem)]'
                  : 'text-[clamp(2.9rem,9vw,8rem)]',
              )}
            >
              {lock.title}
            </h1>

            {isMeeting ? (
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="font-mono text-2xl tabular-nums text-acid sm:text-3xl">
                  {startsIn !== null && startsIn > 0
                    ? `starts in ${countdown(startsIn)}`
                    : 'starting now'}
                </div>
                {lock.joinUrl ? (
                  <LinkButton href={lock.joinUrl} target="_blank" size="lg" className="gap-3">
                    Join the call
                    <ArrowUpRight className="size-4" />
                  </LinkButton>
                ) : (
                  <span className="text-sm text-muted">No meeting link on this event.</span>
                )}
              </div>
            ) : null}

            {body ? (
              <div
                className={cn(
                  'mt-7 max-w-3xl border-l-2 border-acid bg-surface/60 px-5 py-4 backdrop-blur-sm',
                  lock.kind === 'text' && 'mt-9',
                )}
              >
                <p
                  className={cn(
                    'whitespace-pre-wrap text-pretty text-cream/90',
                    lock.kind === 'text'
                      ? 'text-2xl leading-snug sm:text-3xl'
                      : 'text-base leading-7 sm:text-lg',
                  )}
                >
                  {body.length > 900 ? `${body.slice(0, 900).trimEnd()}…` : body}
                </p>
              </div>
            ) : null}

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {isMeeting && lock.joinUrl ? (
                <Button size="lg" onClick={copyJoin} variant="outline" className="gap-2">
                  <Copy className="size-4" />
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
              ) : null}

              {demo ? (
                <Button size="lg" onClick={onDismiss} className="gap-2">
                  <X className="size-4" />
                  End preview
                </Button>
              ) : (
                <>
                  <HoldToDismiss label="Hold to dismiss" onDone={() => onDismiss?.()} />
                  <Button
                    size="lg"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onSnooze?.(5)}
                    className="gap-2"
                  >
                    Snooze 5
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onSnooze?.(10)}
                    className="gap-2"
                  >
                    Snooze 10
                  </Button>
                </>
              )}
            </div>

            {!canPlay && soundOn ? (
              <button
                type="button"
                onClick={() => {
                  void unlockAudio().then((ok) => {
                    setCanPlay(ok)
                    if (ok) setSoundOn(true)
                  })
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xs border border-amber/40 bg-amber/10 px-3 py-2 text-xs text-amber"
              >
                <Volume2 className="size-3.5" />
                Tap anywhere to enable the alarm sound
              </button>
            ) : null}
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="label-mono text-dim">
            {demo ? 'Nothing is actually blocked' : 'This is your screen now'}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (!fullscreen.active) void fullscreen.enter()
                else void fullscreen.exit()
              }}
              className="gap-2"
            >
              <Maximize2 className="size-3.5" />
              {fullscreen.active ? 'Leave full screen' : 'Full screen'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSoundOn((value) => !value)}
              className="gap-2"
              aria-label={soundOn ? 'Mute alarm' : 'Unmute alarm'}
            >
              {soundOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
              {soundOn ? 'Sound on' : 'Muted'}
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
