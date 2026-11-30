# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's **private
vulnerability reporting** flow for this repository (Security → Report a
vulnerability), or contact the maintainer through the repository profile.

Include:

- what is affected
- how to reproduce it
- the impact you believe it has
- any suggested fix

Do not include live credentials, calendar secret URLs, database URLs or full
logs containing personal data. Redact them.

## Supported versions

Only the current `main` branch is supported. If you deploy a fork, you own its
security updates and dependency patching.

## Secrets and data

This app handles authentication, database credentials, personal schedules and
calendar feeds. Treat all of the following as secrets:

- `CLERK_SECRET_KEY`
- `DATABASE_URL`, `DATABASE_URL_UNPOOLED`
- calendar secret iCal URLs
- personal API tokens (`lk_…`) and their Shortcuts
- lock in titles, bodies, meeting links and schedules

Never commit them, log them, paste them into an issue or include them in a
screenshot. If a secret is exposed, rotate or revoke it immediately and check
provider audit logs. Revoking a Lock in! token in Settings invalidates it
without touching the rest of the account.

## Expected security properties

- Only `VITE_*` environment variables reach the client.
- Server functions require an active Clerk session and scope every query by
  `user_id`.
- `/api/lockin` accepts only a SHA-256-hashed personal token; raw tokens are
  shown once.
- Calendar URLs pass the SSRF guard, redirects are re-validated hop by hop, and
  feed bodies are capped at 2 MB.
- ICS content is untrusted data. Recurrence expansion is bounded.
- Calendar feeds are read-only; the app never writes to a provider.
- No RLS: authorization is app-level. Add RLS before exposing direct database
  access from clients.

If you find a path that breaks one of these properties, report it privately.
