# Contributing to Lock in!

Thanks for improving the takeover. This document covers the local workflow, the
checks we expect, and how to get a PR merged.

## 1. Set up

Requirements: Bun 1.4+, a Clerk application, and a Neon project.

```sh
bun install
cp .env.example .env.local
# fill in Clerk and Neon, then:
bun run db:push
bun run dev
```

Open <http://localhost:4100>. Port 4100 is reserved; do not use 3000.

For the free-tier key checklist and the safe desktop-file handoff, see
`docs/credentials.md`. Never paste keys into chat or a PR.

Use a branch per change:

```sh
git switch -c feat/short-description
```

## 2. Checks before a PR

Run the same gate CI runs:

```sh
bun run check
```

That is `typecheck` + `bun test` + `bun run build`. If you want them separately:

```sh
bun run typecheck
bun test
bun run build
```

CI also installs with `bun install --frozen-lockfile`. Commit `bun.lock` whenever
`package.json` changes.

If a change touches a route, run `bun run generate-routes` and commit the updated
`src/routeTree.gen.ts`.

If a change touches the schema, generate a migration and commit it:

```sh
bun run db:generate
```

## 3. Tests

Tests live next to the code as `*.test.ts` and run with Bun's test runner.

- Database and schema behavior uses PGlite; no Neon connection is needed.
- The ICS parser is tested with fixture calendars: timezones, folding, all-day,
  recurrence, EXDATE and cancelled events.
- The time parser is tested against Siri-style phrases in English and Swedish.
- URL and SSRF behavior belongs in `url-guard.test.ts`.
- Add a regression test for every bug fix where practical.
- Tests must not depend on `.env.local`, real keys or external network access.

## 4. UI changes

- Use the existing tokens (`bg-ink`, `text-cream`, `bg-acid`, `border-line`,
  `font-display`, `label-mono`) rather than new colours.
- Check desktop and a 390px mobile viewport. The dashboard grid must not create
  horizontal overflow; use `min-w-0` on grid children.
- The takeover must be usable with a keyboard, and `prefers-reduced-motion`
  must disable the loops.
- Include before/after screenshots in the PR for visible changes.

## 5. PR checklist

- [ ] `bun run check` passes.
- [ ] New behavior has a test or a documented reason it cannot.
- [ ] Schema changes include a migration.
- [ ] `README.md`, `.env.example` or `AGENTS.md` updated if a command, env var or
      boundary changed.
- [ ] No secrets, `.env.local`, `.neon` or `.vercel` files in the diff.
- [ ] Screenshots for UI work.

## 6. Deploying

Production deploys are owned by the repo maintainer. If GitHub Actions minutes
run out, use `./scripts/local-ci.sh --auto`; see `README.md` for the optional
Vercel gate.

## 7. Where to ask

Open an issue with the bug template, or use the contact in `SUPPORT.md`. For
security issues, follow `SECURITY.md` and do not open a public issue.
