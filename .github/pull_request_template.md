<!--
Thanks for the PR. Fill in every section. CI runs typecheck, tests and build;
a green CI is required before merge.
-->

## What

<!-- The visible or behavioral change, in one or two sentences. -->

## Why

<!-- The problem, the linked issue, or the use case. -->

## Verification

```sh
bun run check
```

Paste the test summary and any manual checks. For UI changes, include a
screenshot or a short description of what you checked at a mobile viewport.

## Checklist

- [ ] `bun run check` passes locally
- [ ] Added or updated tests for the changed behavior
- [ ] Added a Drizzle migration if the schema changed
- [ ] No secrets, `.env.local`, personal data or credentials in the diff
- [ ] Updated `README.md`, `.env.example` or `AGENTS.md` if behavior changed
- [ ] Kept the PR focused and did not rewrite unrelated files

## Deploy notes

<!-- Env vars, migrations, Vercel settings or follow-ups. Delete if none. -->
