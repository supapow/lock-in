# Credentials and CLIs

Checklist for bootstrapping a developer or an agent. Written for macOS/Linux;
adapt the install commands for Windows.

**Do not paste API keys into chat.** For a hosted deploy, the user puts keys in a
temporary `.env`-style file on their Desktop and `scripts/import-secrets.mjs`
moves them to Vercel. The agent never opens or prints that file.

## 1. Install the CLIs

Install missing tools after telling the user what will be installed. Verify each
one and its auth state before using it.

| Tool | Install | Sign in | Notes |
|---|---|---|---|
| Bun | `curl -fsSL https://bun.sh/install \| bash` or `brew install bun` | — | Required |
| GitHub | `brew install gh` or the official installer | `gh auth login` | Free account |
| Vercel | `npm i -g vercel` | `vercel login` | Free Hobby plan |
| Neon | `npm i -g neonctl` | `neon login` | Free tier |
| Clerk | `npm i -g @clerk/cli` | `clerk auth login` | Free development instance |
| Cloudflare | `npm i -g cf` or `npm i -g wrangler` | `cf auth login` / `wrangler login` | Optional |
| OpenSSL | preinstalled on macOS/Linux | — | Not needed by Lock in! today |

Quick checks:

```sh
bun --version
gh auth status
vercel whoami
neon me
clerk whoami
```

If a CLI is missing, say which one and install the official package. Do not
install random global packages or run untrusted install scripts.

## 2. Free tiers and where the keys come from

| Key(s) | Where | Free? |
|---|---|---|
| GitHub repo + Actions | github.com | Yes |
| `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk dashboard → application → API keys | Yes, development instance |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon console → project → Connect | Yes, Free plan |
| Vercel project + env vars | vercel.com | Yes, Hobby plan |

Lock in! does not need an AI provider key, object storage, or an encryption key.
Calendar feeds are URLs the user creates in their calendar provider.

## 3. Neon

```sh
neon projects create --name lock-in --region-id aws-eu-central-1
neon connection-string main --project-id <id> --pooled --ssl require
neon connection-string main --project-id <id> --ssl require
```

Put the pooled URL in `DATABASE_URL` and the direct URL in
`DATABASE_URL_UNPOOLED`. Run `bun run db:push` (first setup) or
`bun run db:migrate` (committed migrations).

## 4. Clerk

```sh
clerk apps create "Lock in!"
clerk link --app <app_id>
clerk env pull          # writes VITE_CLERK_PUBLISHABLE_KEY + CLERK_SECRET_KEY
```

A development instance is enough for local work. For a public launch, use a
domain you control and promote the instance:

```sh
clerk deploy --domain your-domain.example
```

## 5. Vercel

```sh
vercel link
vercel env add DATABASE_URL production
vercel env add DATABASE_URL_UNPOOLED production
vercel env add VITE_CLERK_PUBLISHABLE_KEY production
vercel env add CLERK_SECRET_KEY production
vercel --prod
```

Prefer the safe handoff instead of echoing values:

```sh
bun run secrets:import -- --file ~/Desktop/lock-in-secrets.env --dry-run
bun run secrets:import -- --file ~/Desktop/lock-in-secrets.env \
  --target vercel --environment all --delete
```

`vercel env ls` is acceptable: it shows names, not values.

## 6. Never commit

`.env.local`, `.env.clerk.local`, `.neon`, `.vercel`, `.neon-create.json`,
`.clerk-create.json`, API tokens, calendar secret URLs. Check `git status`
before every commit.
