# How this repo is wired for agents

This note records the engineering conventions behind `AGENTS.md`. It contains no
personal paths, credentials or machine-specific values.

## What we kept from the Launchpad starter

- **Read order.** Product context, repo map and commands before rules.
- **Explicit verification.** `bun run typecheck`, `bun test` and `bun run build`
  are named steps, not "make sure it works".
- **Hermetic tests.** PGlite for Postgres, fixture calendars for ICS, pure
  functions for time parsing. No real keys or external network.
- **Server-only boundaries.** Auth, DB, calendar fetch and token hashing never
  leak into the client bundle.
- **Small, single-purpose PRs** with screenshots for UI changes.
- **A clean push is not a deployment.** Check Vercel before calling it live.

## What changed for Lock in!

| Starter pattern | What we did | Why |
|---|---|---|
| Notes / chat / AI / capture demo | Removed | The product is the takeover; dead demos add surface area. |
| Puppeteer + Chromium | Removed | No browser automation is needed. |
| Clerk invite gate | Removed | Use Clerk's Restricted sign-up instead of a second gate. |
| AI encryption key | Removed | Nothing is encrypted at rest except hashed API tokens. |
| Node crypto in a shared module | Moved to Web Crypto | Avoids `node:crypto` leaking into the client bundle. |
| One-shot fetch | Redirect-by-redirect SSRF validation | Calendar URLs are user-controlled. |
| Native-only alert apps | PWA first, native shells later | Ship the web beta; be honest about Cmd-Tab. |

## Product rules that are easy to break

- `fireAt` and `startsAt` are different times. Preserve both.
- A calendar sync must not undo a snooze. `setWhere status = 'scheduled'`.
- The engine needs both the 5s heartbeat and the exact timeout.
- Overlay dismissal is a hold, but it must also work with Enter and Space.
- UI copy must not promise OS-level blocking or closed-tab alerts.
