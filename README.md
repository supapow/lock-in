# Lock in!

**The screen you can't ignore.** Full-screen takeovers for meetings, timers,
messages and reminders — on Mac, iPhone and iPad, from one web app.

Lock in! is a web-native answer to full-screen reminder apps: no install to
start, calendar sync from a read-only iCal feed, a Siri shortcut, and an alarm that takes
over the window when something actually matters.

**Live beta:** <https://lock-in-jade-one.vercel.app> · **Repo:**
<https://github.com/supapow/lock-in>

![The Lock in! landing page](docs/hero.png)

![A full-screen lock in takeover](docs/overlay.png)

> Status: web beta. The overlay takes over the app window and holds the screen
> awake; a browser can't block Cmd-Tab. Native Mac and iOS shells with App
> Intents are the next milestone. Intel and Apple Silicon are both supported
> because the app is the browser.

## What it does

- **Meetings.** Paste a read-only iCal feed. Lock in! imports 45 days, expands
  recurring events, finds the Zoom/Meet/Teams link, and fires before the call
  with your lead time applied.
- **Timers.** Start 5/10/25/50/90 minutes, or any length. At zero the screen
  becomes the message.
- **Messages.** Write the thing future-you needs to hear. It returns at the
  exact time, in 6rem type, with the rest of the screen blurred.
- **Reminders.** Ask Siri, use the API, or type it. Same takeover.
- **Siri + Shortcuts.** One personal token and one Shortcut make
  “Hey Siri, lock me in at 14” work on Mac, iPhone and iPad.
- **Pause.** Snooze a takeover or pause all alerts for 15 minutes, an hour, or
  until 9am.

## Stack

| Layer | Choice |
|---|---|
| App | TanStack Start + Vite + Nitro, SPA mode |
| UI | React 19 + Tailwind CSS v4 + a small in-house component kit |
| Auth | Clerk (`@clerk/tanstack-react-start`) |
| Database | Neon Postgres (`@neondatabase/serverless`) |
| ORM | Drizzle (`neon-serverless`; PGlite in tests) |
| Deploy | Vercel |
| Alert runtime | In-tab scheduler + Web Notifications + Web Audio + Wake Lock |
| PWA | Web app manifest + service worker + generated icons |
| CI | GitHub Actions, with optional Local-CI fallback |

The app is a single TanStack Start project. Server functions and one server
route (`/api/lockin`) run on Vercel; the client owns the countdown and overlay.

## Product model

A **lock in** is a scheduled takeover:

```ts
{
  kind: 'meeting' | 'timer' | 'text' | 'reminder'
  title: string
  body?: string
  joinUrl?: string
  fireAt: Date        // when the overlay appears
  startsAt?: Date     // the real meeting start, for "starts in"
  status: 'scheduled' | 'fired' | 'snoozed' | 'done' | 'cancelled'
  source: 'manual' | 'calendar'
}
```

Calendar imports are lock ins with `source = 'calendar'` and a stable
`sourceEventUid`. Upserts make sync idempotent and keep a user's snooze intact.

```text
browser ── getDashboardFn ──▶ Neon (schedule, settings, feeds)
   │                              ▲
   │  /api/lockin (token) ────────┘
   │
   └─ due? ──▶ /lock/:id ──▶ blur + alarm + join + hold-to-dismiss
```

## Quick start

Requirements: Bun 1.4+, a Clerk application, and a Neon project.

```sh
bun install
cp .env.example .env.local

# Clerk (development instance is fine for local work)
clerk link
clerk env pull

# Neon: pooled for application traffic, direct for migrations
neon link --project-id <project-id>

bun run db:push
bun run dev
```

Open <http://localhost:4100>. Port 4100 is reserved for this app.

### Environment

```env
DATABASE_URL=postgres://...pooler.../neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgres://...direct.../neondb?sslmode=require
VITE_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
# APP_URL=https://your-domain.example   # optional, used in API snippets
```

`DATABASE_URL` is for application traffic. `DATABASE_URL_UNPOOLED` is used by
Drizzle Kit; never point migrations at the pooler. `VITE_*` values reach the
browser. Everything else stays server-side.

### Database

```sh
bun run db:generate   # after editing src/db/schema.ts
bun run db:push       # apply to Neon for a first setup
bun run db:migrate    # or apply committed migrations
bun run db:studio
```

The committed migration lives in `drizzle/`. Tests execute it against PGlite,
so the migration itself is tested.

## Siri + Shortcuts

1. Sign in and open **Settings → Siri + Shortcuts**.
2. Create a token. Copy it once.
3. In Apple Shortcuts, create “Lock in”:
   - **Ask for Input** (Text): “When should I lock in?”
   - **Get Contents of URL** — `https://your-app/api/lockin`
   - Method `GET`, query: `token`, `at` = Provided Input, `kind` = `reminder`
4. Say **“Hey Siri, Lock in.”**

The same token works over HTTP:

```sh
curl -X POST https://your-app/api/lockin \
  -H "Authorization: Bearer lk_..." \
  -H "content-type: application/json" \
  -d '{"at":"14:30","kind":"meeting","title":"Design review","url":"https://meet.google.com/..."}'

# or, for Shortcuts:
GET /api/lockin?token=lk_...&at=14&kind=text&text=Close%20the%20tab
```

`at` accepts `14`, `14:30`, `2pm`, `in 25 min`, `om 20 min`, `tomorrow 9`,
`imorgon 9`, `now`, and ISO timestamps. It is interpreted in the account time
zone. Tokens are stored as SHA-256 hashes and can be revoked at any time.

## Calendar feeds

![Add Google Calendar](docs/calendar.png)

The Calendar page has an **Add Google Calendar** button that opens the exact
setting Google hides, with the same guided flow for Outlook and iCloud. Paste
the secret iCal address once; after that it is read-only and automatic.

Use the calendar's **secret iCal address**:

- **Google Calendar** — Settings → the calendar → “Secret address in iCal format”.
- **Outlook** — Settings → Calendar → Shared calendars → Publish → ICS link.
- **iCloud** — Share calendar → Public calendar → copy the `webcal://` link and
  change it to `https://`.

The parser supports unfolded lines, TZID/UTC/floating times, all-day dates,
`DURATION`, `EXDATE`, cancelled events, and DAILY/WEEKLY/MONTHLY `RRULE`s with
`INTERVAL`, `COUNT`, `UNTIL` and `BYDAY`. Feeds are fetched with an SSRF guard
and a 2 MB cap; redirects are re-validated at every hop.

## Verification

```sh
bun run check
# typecheck + bun test + production build
```

Tests are hermetic: PGlite for Postgres, fixture calendars for the ICS parser,
and pure functions for the natural-language time parser. CI uses dummy Clerk
values so the production build can prerender; it needs no repository secrets.

```sh
bun test
bun run typecheck
bun run build
```

## Deploy to Vercel

1. Push the repo to GitHub and import it into Vercel.
2. Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `VITE_CLERK_PUBLISHABLE_KEY` and
   `CLERK_SECRET_KEY` for production and preview.
3. Add the production domain in Clerk and switch to a production instance when
   you have a domain to verify. Development keys work for a beta but show
   Clerk's development affordances and have usage limits.
4. Run `bun run db:migrate` against the direct Neon URL.
5. Deploy and check the Vercel build logs; a clean `git push` is not proof that
   production is live.

`vercel.json` uses Bun for install and build. `neon.ts` keeps Neon Auth off
because Clerk owns identity, and gives non-default branches a 7-day TTL.

## Local-CI

`scripts/local-ci.sh` runs the same steps as `.github/workflows/ci.yml` when
GitHub Actions minutes run out. `scripts/vercel-gate.mjs` is an optional Vercel
ignored-build gate that accepts the `ci/local` commit status as evidence.

```sh
./scripts/local-ci.sh --auto
./scripts/local-ci.sh --status --sha <merge-sha>
```

To gate production deploys, set the Vercel **Ignored Build Step** to
`node scripts/vercel-gate.mjs` and give it a read-only `GITHUB_READ_TOKEN`.
Leave it off until the repo has a CI history; the gate is deliberately
fail-closed.

## Limits (read before trusting it with your reputation)

- A browser tab cannot block Cmd-Tab. The take over is full-window, not
  full-OS.
- The alarm needs the app open. Calendar sync and scheduling live on the
  server, so nothing is lost when the tab closes, but the takeover cannot fire
  from a closed tab.
- iOS notifications require the PWA to be added to the Home Screen for the best
  behaviour. Background push is a future step.
- Development Clerk instances are not meant for real traffic.
- No RLS: server functions scope every query by `user_id`. Add RLS before any
  direct client database access.

## Roadmap

- Native macOS menu-bar shell (universal binary) with a real all-window overlay.
- Native iOS app with App Intents so Siri calls the app directly.
- Background push for closed-tab alerts.
- Shared/team lock ins and accountability rooms.
- Recurring personal timers and streaks.

## Repo map

```text
src/routes/              file-based routes (marketing, app, lock, api, demo)
src/components/lockin/   overlay, engine, create form, upcoming list
src/lib/                 time parser, ICS parser, brand/kind helpers, browser APIs
src/server/              auth, DB, lock ins, calendar, tokens, settings, SSRF guard
src/db/schema.ts         users, lockins, calendar_feeds, user_settings, api_tokens
drizzle/                 generated SQL migration
scripts/                 icons, Local-CI, secret import
docs/                    credentials and agent notes
.github/workflows/       CI and deploy-status checks
public/                  manifest, service worker, generated icons
```

## License

MIT. See [LICENSE](LICENSE).
