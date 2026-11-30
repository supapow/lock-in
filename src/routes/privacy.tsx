import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/privacy')({ component: Privacy })

function Privacy() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8">
      <Link to="/" className="text-sm text-muted hover:text-cream">
        ← Back
      </Link>
      <div className="label-mono mt-10 text-acid">Privacy</div>
      <h1 className="mt-3 font-display text-5xl leading-none">Short version: your schedule is yours.</h1>
      <div className="mt-8 space-y-6 text-sm leading-7 text-cream/75">
        <p>
          Lock in! stores the minimum needed to show you a takeover: a Clerk user id, your email,
          name and avatar, the lock ins and calendar feeds you add, your alert settings, and audit
          rows for actions such as creating a lock in or a token.
        </p>
        <p>
          Calendar feeds are read-only iCal URLs. We fetch them server-side, store the meeting
          title, times, location, description and join link, and never write back to your calendar
          provider. The URL itself is stored so we can re-sync; delete the feed to remove it.
        </p>
        <p>
          API tokens are stored as SHA-256 hashes. The raw token is shown once. The alarm sound is
          generated in your browser; no record of it leaves the device.
        </p>
        <p>
          We do not sell data, run advertising pixels, or share your schedule with third parties.
          Infrastructure is Neon (Postgres), Clerk (identity) and Vercel (hosting). Contact the
          operator of this deployment for access or deletion requests.
        </p>
        <p className="text-xs text-dim">
          This is a beta product page, not a substitute for a lawyer. Last updated November 2026.
        </p>
      </div>
    </div>
  )
}
