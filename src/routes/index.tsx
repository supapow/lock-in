import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { Show, SignInButton } from '@clerk/tanstack-react-start'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  Lock,
  MessageSquare,
  Mic,
  Smartphone,
  Sparkles,
  Timer,
  Volume2,
} from 'lucide-react'
import { LockOverlay } from '#/components/lockin/lock-overlay'
import { useNow } from '#/lib/browser'
import { countdown } from '#/lib/time'
import type { LockInView } from '#/components/lockin/types'

export const Route = createFileRoute('/')({ component: Landing })

const MODES = [
  {
    id: 'meeting',
    icon: CalendarDays,
    label: 'Meeting',
    title: 'The call does not wait.',
    copy: 'Import your calendar and Lock in! takes the screen before the call. Join link already there.',
    example: '“Standup — starts in 00:42”',
  },
  {
    id: 'timer',
    icon: Timer,
    label: 'Timer',
    title: 'Ten minutes. Actually ten.',
    copy: 'Start a focus timer. When it ends, the screen ends with it. You get told, not notified.',
    example: '“TIME’S UP. Close the tab.”',
  },
  {
    id: 'text',
    icon: MessageSquare,
    label: 'Message',
    title: 'Words from past you.',
    copy: 'Write the thing you need to hear. It comes back at the exact time you chose, unskippable.',
    example: '“You said you’d stop at 17:00.”',
  },
  {
    id: 'reminder',
    icon: Mic,
    label: 'Reminder',
    title: 'A poke with a billboard.',
    copy: 'Ask Siri, type it, or schedule it. It arrives as a full-screen takeover instead of a badge.',
    example: '“Hey Siri, lock me in at 14.”',
  },
] as const

const FAQ = [
  {
    q: 'Does it really block my whole screen?',
    a: 'Lock in! takes over its own window or browser tab with a blurred, full-screen overlay and holds the screen awake. Installed as an app, it goes full screen. A browser cannot stop you from Cmd-Tabbing away — that is the one honest limit of the web version. A native Mac shell is next.',
  },
  {
    q: 'Does it work if the tab is closed?',
    a: 'The takeover needs Lock in! open (or installed and running). Calendar sync and scheduling live on the server, so nothing is lost. Background push alerts are the next step.',
  },
  {
    q: 'How does the calendar connection work?',
    a: 'Paste the secret iCal address from Google Calendar, Outlook or iCloud. Read-only, no OAuth, no access to your inbox. We import the next 45 days, expand recurring meetings, and pull out video-call links automatically.',
  },
  {
    q: 'How does Siri work without a native app?',
    a: 'Through Apple Shortcuts. You create one shortcut named “Lock in” that calls your personal Lock in! URL. Then “Hey Siri, lock in at 14” runs the shortcut on Mac, iPhone and iPad. Setup takes about a minute.',
  },
  {
    q: 'Does it work on Intel Macs?',
    a: 'Yes. The app is a web app, so it runs anywhere a modern browser runs — Apple Silicon, Intel, iPhone, iPad, Windows and Android. That is also why there is nothing to install on day one.',
  },
  {
    q: 'What does it cost?',
    a: 'Free while in beta. No card. Create an account, import a calendar, and see if it makes you better at being on time.',
  },
]

function FakeLockCard() {
  const now = useNow(1000)
  const [start] = useState(() => new Date(Date.now() + 8 * 60_000 + 42_000))
  return (
    <div className="relative">
      <div className="absolute -inset-3 border border-acid/20" />
      <div className="absolute -right-4 -top-4 size-24 border border-line/70 bg-ink/60 backdrop-blur-sm" />
      <div className="relative overflow-hidden border border-line bg-ink-soft">
        <div className="h-1.5 tape" />
        <div className="border-b border-line p-4">
          <div className="flex items-center justify-between">
            <div className="label-mono flex items-center gap-2 text-signal">
              <span className="size-1.5 rounded-full bg-signal animate-blink" />
              Live takeover
            </div>
            <div className="label-mono text-dim">13:59:18</div>
          </div>
        </div>
        <div className="relative p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-30" />
          <div className="relative">
            <div className="label-mono mb-4 inline-flex items-center gap-2 border border-acid/40 bg-acid/10 px-2.5 py-1.5 text-acid">
              <Clock3 className="size-3" /> Meet
            </div>
            <div className="font-display text-5xl leading-[0.9] sm:text-6xl">
              Daily standup
            </div>
            <div className="mt-4 font-mono text-2xl tabular-nums text-acid">
              starts in {countdown(start.getTime() - now.getTime())}
            </div>
            <div className="mt-6 flex gap-2">
              <span className="inline-flex h-10 items-center gap-2 bg-acid px-4 text-sm font-semibold text-black">
                Join the call <ArrowUpRight className="size-4" />
              </span>
              <span className="inline-flex h-10 items-center border border-line-strong px-4 text-sm text-cream">
                Snooze 5
              </span>
            </div>
            <div className="mt-8 border-l-2 border-acid bg-surface/70 px-4 py-3 text-sm leading-6 text-cream/80">
              “Sprint review at 15:00 — bring the demo, not the excuses.”
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-4 py-3">
          <div className="label-mono text-dim">Hold to dismiss</div>
          <div className="flex items-center gap-3 text-dim">
            <Volume2 className="size-4" />
            <Lock className="size-4" />
          </div>
        </div>
      </div>
    </div>
  )
}

function Marquee() {
  const items = [
    'No more “sorry, I missed it”',
    'Timers that end loud',
    'Reminders that stick',
    'Works with Siri',
    'Your calendar, weaponized',
    'Mac · iPhone · iPad',
  ]
  const row = [...items, ...items]
  return (
    <div className="overflow-hidden border-y border-line bg-acid py-2 text-black">
      <div className="flex w-max animate-marquee whitespace-nowrap">
        {[0, 1].map((group) => (
          <div key={group} className="flex shrink-0">
            {row.map((item, index) => (
              <span
                key={`${group}-${index}`}
                className="label-mono inline-flex items-center gap-6 px-6"
              >
                {item}
                <span className="text-black/50">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function SectionLabel({ number, children }: { number: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-center gap-3">
      <span className="label-mono border border-line px-2 py-1 text-dim">{number}</span>
      <span className="label-mono text-muted">{children}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}

function Landing() {
  const [preview, setPreview] = useState(false)
  const now = new Date()
  const demoLock: LockInView = {
    id: 'demo',
    kind: 'text',
    title: 'You said five more minutes.',
    body: 'That was forty minutes ago. Close the tab. Write the thing you promised.',
    joinUrl: null,
    fireAt: now,
    startsAt: now,
    endsAt: null,
    status: 'scheduled',
    source: 'manual',
  }

  return (
    <div>
      {preview ? (
        <LockOverlay
          lock={demoLock}
          demo
          soundEnabled={false}
          onDismiss={() => setPreview(false)}
        />
      ) : null}

      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
        <div className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-acid/10 blur-[120px]" />
        <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-24 lg:pt-20">
          <div>
            <div className="inline-flex items-center gap-2 border border-line bg-surface/70 px-3 py-2">
              <span className="size-1.5 rounded-full bg-acid" />
              <span className="label-mono text-muted">
                Full-screen alerts for people who miss things
              </span>
            </div>
            <h1 className="mt-7 font-display text-[clamp(3.5rem,9vw,7.4rem)] leading-[0.84] tracking-tight">
              The screen
              <br />
              you can&apos;t
              <br />
              <span className="text-acid">ignore.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-cream/75">
              Lock in! blurs everything else and takes over your Mac, iPhone or iPad when a
              meeting, timer, reminder or note is due. No banners. No badges. No “sorry, I
              missed it.”
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xs bg-acid px-6 text-sm font-semibold text-black transition-colors hover:bg-acid-deep">
                    Get locked in — free
                    <ArrowRight className="size-4" />
                  </button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <Link
                  to="/app"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xs bg-acid px-6 text-sm font-semibold text-black transition-colors hover:bg-acid-deep"
                >
                  Open your dashboard
                  <ArrowRight className="size-4" />
                </Link>
              </Show>
              <button
                type="button"
                onClick={() => setPreview(true)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xs border border-line-strong px-6 text-sm font-semibold text-cream transition-colors hover:border-acid/60 hover:bg-surface"
              >
                Feel a lock in
                <Sparkles className="size-4" />
              </button>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
              <span className="inline-flex items-center gap-2">
                <Check className="size-3.5 text-acid" /> Free while in beta
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="size-3.5 text-acid" /> No install required
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="size-3.5 text-acid" /> Intel + Apple Silicon
              </span>
            </div>
          </div>
          <div className="relative lg:pl-6">
            <FakeLockCard />
          </div>
        </div>
      </section>

      <Marquee />

      <section id="modes" className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <SectionLabel number="01">Four ways to lock in</SectionLabel>
        <div className="grid gap-5 sm:grid-cols-2">
          {MODES.map((mode, index) => {
            const Icon = mode.icon
            return (
              <article
                key={mode.id}
                className="group relative border border-line bg-surface p-6 transition-colors hover:border-acid/50 sm:p-8"
              >
                <div className="absolute right-5 top-5 label-mono text-dim">
                  0{index + 1}
                </div>
                <div className="flex size-11 items-center justify-center border border-line-strong text-acid transition-colors group-hover:border-acid/60 group-hover:bg-acid/10">
                  <Icon className="size-5" />
                </div>
                <div className="label-mono mt-6 text-muted">{mode.label}</div>
                <h3 className="mt-2 font-display text-3xl leading-none sm:text-4xl">
                  {mode.title}
                </h3>
                <p className="mt-4 text-sm leading-7 text-cream/65">{mode.copy}</p>
                <div className="mt-6 border-t border-line pt-4 font-mono text-xs text-acid/80">
                  {mode.example}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section id="how" className="border-y border-line bg-ink-soft">
        <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
          <SectionLabel number="02">How it works</SectionLabel>
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <div>
              <h2 className="font-display text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.9]">
                Three steps.
                <br />
                <span className="text-acid">Zero chances</span>
                <br />
                to forget.
              </h2>
              <p className="mt-6 max-w-md text-base leading-7 text-muted">
                Lock in! is not a notification with extra steps. It is a deliberate interruption
                you schedule on purpose, because future-you has proven untrustworthy with a
                silent phone.
              </p>
            </div>
            <ol className="divide-y divide-line border-y border-line">
              {[
                {
                  title: 'Say it, type it, or import it',
                  body: 'Ask Siri, type “in 25 minutes”, or paste your calendar’s secret iCal URL. Recurring meetings and video links come along for free.',
                },
                {
                  title: 'We guard the time',
                  body: 'Your schedule is stored server-side. When the moment gets close, the app pricks up its ears and waits for the second.',
                },
                {
                  title: 'The screen stops being yours',
                  body: 'Everything else blurs. The thing you chose fills the screen with a sound you can mute and a dismiss button you have to hold.',
                },
              ].map((step, index) => (
                <li key={step.title} className="grid gap-4 py-7 sm:grid-cols-[auto_1fr] sm:gap-8">
                  <div className="font-display text-5xl leading-none text-acid/80">
                    0{index + 1}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <SectionLabel number="03">Your calendar, weaponized</SectionLabel>
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="font-display text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.9]">
              Import once.
              <br />
              Never <span className="text-acid">miss again.</span>
            </h2>
            <p className="mt-6 max-w-lg text-base leading-7 text-muted">
              No OAuth dance. Paste the read-only iCal address your calendar already publishes.
              Lock in! imports the next 45 days, expands recurring events, finds the Zoom, Meet
              or Teams link, and schedules the takeover before the call.
            </p>
            <ul className="mt-7 space-y-3 text-sm text-cream/80">
              {[
                'Works with Google Calendar, Outlook and iCloud',
                'Lead time from 0 to 60 minutes',
                'Read-only: we never see your inbox',
                'Auto-detects 60+ meeting providers',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="mt-0.5 size-4 shrink-0 text-acid" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to="/app/calendar"
              className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-acid hover:text-acid-deep"
            >
              Connect a calendar <ArrowUpRight className="size-4" />
            </Link>
          </div>
          <div className="relative border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="label-mono text-muted">Calendar feeds</div>
              <div className="label-mono text-acid">Synced 2m ago</div>
            </div>
            <div className="divide-y divide-line">
              {[
                ['Work', 'Google Calendar', '38 meetings', 'bg-acid'],
                ['Personal', 'iCloud', '12 events', 'bg-[#4fb8b2]'],
                ['Side project', 'Outlook', '6 meetings', 'bg-[#ffb01f]'],
              ].map(([name, source, count, color]) => (
                <div key={name} className="flex items-center gap-4 px-5 py-4">
                  <span className={`size-2.5 ${color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{name}</div>
                    <div className="text-xs text-dim">{source}</div>
                  </div>
                  <div className="font-mono text-xs text-muted">{count}</div>
                </div>
              ))}
            </div>
            <div className="border-t border-line bg-ink p-5">
              <div className="label-mono mb-3 text-dim">Next takeover</div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-display text-2xl">Sprint review</div>
                  <div className="mt-1 text-xs text-muted">Today · 15:00 · 1 min lead</div>
                </div>
                <div className="border border-acid/40 bg-acid/10 px-3 py-2 font-mono text-sm text-acid">
                  -00:42
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="siri" className="border-y border-line bg-acid text-black">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:items-center lg:py-24">
          <div>
            <div className="label-mono mb-5 text-black/60">Shortcuts + Siri</div>
            <h2 className="font-display text-[clamp(2.8rem,7vw,5.6rem)] leading-[0.86]">
              “Hey Siri,
              <br />
              lock me in
              <br />
              at 14.”
            </h2>
            <p className="mt-6 max-w-lg text-base leading-7 text-black/75">
              Make one Shortcut named <strong>Lock in</strong>. Then say it out loud. Siri asks
              when, you say “14”, and the takeover is scheduled before you finish the sentence.
              Works on Mac, iPhone and iPad.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/app/settings"
                className="inline-flex h-11 items-center gap-2 bg-black px-5 text-sm font-semibold text-cream transition-colors hover:bg-[#1f2324]"
              >
                Get your Siri token <ArrowRight className="size-4" />
              </Link>
              <a
                href="/#faq"
                className="inline-flex h-11 items-center gap-2 border border-black/30 px-5 text-sm font-semibold text-black transition-colors hover:bg-black/10"
              >
                Read the setup
              </a>
            </div>
          </div>
          <div className="space-y-4">
            <div className="ml-auto max-w-sm border border-black/20 bg-black p-5 text-cream">
              <div className="label-mono mb-2 text-acid">You</div>
              <p className="text-lg">I need to lock in at 14.</p>
            </div>
            <div className="max-w-sm border border-black/20 bg-acid-deep p-5 text-black">
              <div className="label-mono mb-2 text-black/60">Lock in!</div>
              <p className="text-lg">
                Locked in at 14:00. I will take the screen. You will not miss it.
              </p>
            </div>
            <div className="border border-black/20 bg-black/5 p-5">
              <div className="label-mono mb-3 text-black/60">The whole integration</div>
              <pre className="overflow-x-auto font-mono text-[11px] leading-6 text-black/80">
{`POST /api/lockin
Authorization: Bearer lk_…
{ "at": "14", "kind": "meeting",
  "title": "Design review" }`}
              </pre>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
        <SectionLabel number="04">One app, every screen you own</SectionLabel>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: 'Mac',
              title: 'Mac',
              body: 'Install from your browser and get a dock icon, full-screen takeovers and a shortcut for Siri. Apple Silicon or Intel.',
            },
            {
              icon: 'iPhone',
              title: 'iPhone',
              body: 'Add to Home Screen. Works with iOS Shortcuts, notifications and the full-screen overlay.',
            },
            {
              icon: 'iPad',
              title: 'iPad',
              body: 'The same account and the same schedule, on the screen you actually leave open on the desk.',
            },
          ].map((device) => (
            <div key={device.title} className="border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <div className="label-mono text-dim">{device.icon}</div>
                <Smartphone className="size-4 text-acid" />
              </div>
              <h3 className="mt-8 font-display text-4xl leading-none">{device.title}</h3>
              <p className="mt-3 text-sm leading-7 text-muted">{device.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-xs leading-6 text-dim">
          The web version is the beta. It cannot block Cmd-Tab, and background alerts need the
          app open. Native Mac and iOS shells with App Intents are the next milestone.
        </p>
      </section>

      <section id="faq" className="border-t border-line bg-ink-soft">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.7fr_1.3fr] lg:py-28">
          <div>
            <SectionLabel number="05">Questions</SectionLabel>
            <h2 className="font-display text-[clamp(2.6rem,6vw,4.4rem)] leading-[0.9]">
              The honest
              <br />
              <span className="text-acid">fine print.</span>
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-muted">
              What the web version can and cannot do, before you trust it with your reputation.
            </p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-base font-medium">
                  {item.q}
                  <span className="mt-0.5 text-xl leading-none text-acid transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden border-t border-line">
        <div className="pointer-events-none absolute inset-0 dot-grid opacity-[0.08]" />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-24 text-center sm:px-8">
          <div className="label-mono text-acid">Free while in beta</div>
          <h2 className="mx-auto mt-5 max-w-4xl font-display text-[clamp(3rem,10vw,8rem)] leading-[0.82]">
            Next time,
            <br />
            <span className="text-acid">be there.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-muted">
            Set up your first lock in in under a minute. Import a calendar if you want the whole
            week handled for you.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Show when="signed-out">
              <SignInButton mode="modal">
                <button className="inline-flex h-12 items-center gap-2 bg-acid px-7 text-sm font-semibold text-black transition-colors hover:bg-acid-deep">
                  Get locked in <ArrowRight className="size-4" />
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link
                to="/app"
                className="inline-flex h-12 items-center gap-2 bg-acid px-7 text-sm font-semibold text-black transition-colors hover:bg-acid-deep"
              >
                Open the dashboard <ArrowRight className="size-4" />
              </Link>
            </Show>
            <button
              type="button"
              onClick={() => setPreview(true)}
              className="inline-flex h-12 items-center gap-2 border border-line-strong px-7 text-sm font-semibold transition-colors hover:border-acid/60"
            >
              Feel it first <Sparkles className="size-4" />
            </button>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2 text-dim">
            {['Mac', 'iPhone', 'iPad', 'Intel', 'Apple Silicon'].map((item) => (
              <span key={item} className="label-mono border border-line px-2.5 py-1.5">
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
