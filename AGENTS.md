# Lock in! agent guide

Shared instructions for AI coding agents and humans working in this repository.
Read `README.md` for the product, `CONTRIBUTING.md` for the PR workflow, and
this file for the rules that are easy to get wrong.

## What this repo is

Lock in! is a TanStack Start web app that schedules full-screen takeovers:

- TanStack Start + Vite + Nitro in SPA mode
- React 19 + Tailwind CSS v4
- Clerk auth, users mirrored into Neon
- Neon Postgres + Drizzle
- PGlite tests
- Vercel deploy
- In-tab alarm engine (setTimeout + 5s heartbeat), Web Notifications, Web Audio,
  Wake Lock, PWA shell

The product is the takeover, not a generic notes app. Do not re-add the
starter's notes, chat, AI or Puppeteer demo routes.

## Repo map

- `src/routes/` — file-based TanStack Router routes. `src/routeTree.gen.ts` is generated.
- `src/components/lockin/` — overlay, engine, create form, upcoming list.
- `src/lib/` — time parser, ICS parser, kind helpers, browser APIs.
- `src/server/` — auth, DB, lock ins, calendar sync, tokens, settings, SSRF guard.
- `src/db/schema.ts` — Drizzle schema and the source of truth for migrations.
- `drizzle/` — committed SQL migrations and snapshots.
- `public/` — manifest, service worker, generated icons.
- `scripts/` — icon generation, Local-CI, secret import.
- `.github/workflows/ci.yml` — typecheck, tests and build on every PR.
- `neon.ts` — Neon branch policy (Neon Auth is off; Clerk owns identity).

## Commands

Run from the repo root.

```sh
bun install
bun run dev            # http://localhost:4100
bun run typecheck      # tsc --noEmit
bun test               # PGlite, ICS and time-parser tests
bun run build          # Vite/Nitro production build
bun run check          # typecheck + tests + build
bun run db:generate    # new migration after a schema change
bun run db:push        # apply schema to Neon (uses DATABASE_URL_UNPOOLED)
bun run icons          # regenerate public/icons from scripts/generate-icons.ts
```

Regenerate the route tree with `bun run generate-routes` (or any build) after
adding or renaming a route. Do not edit `src/routeTree.gen.ts` by hand.

Port 4100 is reserved. Do not move it to 3000.

## Environment

Copy `.env.example` to `.env.local`. Clerk and Neon are required for local
development. `DATABASE_URL_UNPOOLED` must be the direct endpoint.

Never commit `.env.local`, `.env.clerk.local`, `.neon-create.json`,
`.clerk-create.json`, `.neon`, `.vercel`, tokens, keys or database URLs.
Only `VITE_*` values reach the browser. Everything else must stay server-side.

## Architecture rules

- Server-only code lives in `src/server`; never import it from a client
  component except through `createServerFn`.
- Do not top-level import `node:*` modules into modules that client components
  import. Keep node-dependent work behind a dynamic import or a server-only
  helper (`calendar-core.ts` is the example). Tokens use Web Crypto for this
  reason.
- Authenticated server functions call `requireActiveViewer()`.
- Every user-owned row is queried with `userId`; do not rely on UI filtering for
  authorization.
- Use Drizzle and add a migration for every schema change. Never edit an applied
  migration.
- ICS feeds are untrusted input. Fetch through `assertPublicUrl`, re-validate
  redirects, cap the body at 2 MB, and parse defensively.
- The countdown engine is the product. Keep the 5s heartbeat and the exact
  setTimeout both in place; sleep/wake and clock drift are normal.
- A snooze is `status = 'snoozed'` with a new `fireAt`. Calendar sync's upsert
  uses `setWhere status = 'scheduled'` so it never undoes a snooze. Preserve it.
- Calendar imports are idempotent on `(user_id, source_event_uid)`. Do not
  schedule a one-off without a stable UID.
- `fireAt` is the overlay time; `startsAt` is the real event start. Do not
  collapse them, or the "starts in" countdown becomes wrong.
- API tokens are hashed with Web Crypto (SHA-256). Never store or log the raw
  token after creation.
- The alarm is generated with the Web Audio API. Do not add a binary sound asset
  that can 404, and keep `unlockAudio()` tied to a user gesture.
- The overlay must remain dismissible by keyboard (Enter/Space hold) as well as
  pointer, and respect `prefers-reduced-motion`.

## Testing

Tests run with `bun test`. PGlite gives real Postgres semantics without a
network. Tests must be hermetic: no real credentials, no external network, no
reliance on a developer's `.env.local`.

When changing behavior, add or update a test:

- schema/query change → PGlite test
- time phrase change → `src/lib/time.test.ts`
- ICS behavior → `src/lib/ics.test.ts`
- URL/capture change → `src/server/url-guard.test.ts`
- UI-only change → run `bun run check`, and include a screenshot in the PR

## CI and PRs

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:
`bun install --frozen-lockfile`, typecheck, tests and build.

- Keep the workflow green before asking for review.
- CI uses dummy Clerk values; do not add real secrets unless the test genuinely
  needs them, and prefer a mock.
- `bun run check` is the local equivalent.
- If GitHub Actions minutes are spent, `./scripts/local-ci.sh --auto` runs the
  same steps and can post the `ci/local` status.
- Use a `type/short-description` branch: `feat/`, `fix/`, `chore/`, `docs/`.
- Use Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
- Keep PRs small and single-purpose. Fill in the PR template, including the
  commands you ran and any UI screenshots.
- Do not force-push shared branches or rewrite published history.

## Deploying

Vercel builds every push to `main`. A clean `git push` does not prove production
is live: check the Vercel deployment status and follow the build logs if it
fails.

Required Vercel env vars: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`,
`VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`.

For migrations, use the direct Neon URL (`DATABASE_URL_UNPOOLED`), not the
pooler. If a deployment fails, `vercel inspect <deployment> --logs` shows the
real error.

## Gotchas

- Clerk development instances show development affordances and have usage
  limits. Promote to a production instance with a verified domain before real
  traffic.
- Clerk's impersonation FAB (`cl-impersonationFab`) only appears while an agent
  impersonates a test user. It is not a product bug; do not hide it in CSS.
- The Chromium pack is gone. Do not reintroduce `puppeteer-core`,
  `@sparticuz/chromium`, or `traceDeps`.
- `BETA_INVITE_REQUIRED` is gone with the invites table. Use Clerk's Restricted
  sign-up if you need a closed beta.
- Keep generated files (`routeTree.gen.ts`, `.output`, `.nitro`) out of commits
  only when the generator already ignores them; `routeTree.gen.ts` is committed
  in this repo today because CI builds from a clean checkout.
- The app is a PWA, not a native app. Do not promise OS-level blocking or
  closed-tab alerts in UI copy.

## Change discipline

- Preserve existing style, naming and component patterns.
- Prefer the smallest change that fixes the root cause.
- Do not remove user work or rewrite unrelated files.
- Update `README.md`, `.env.example` and this file when you change a command,
  environment variable or architectural boundary.
- If a rule here becomes wrong, fix the rule in the same PR as the code.
