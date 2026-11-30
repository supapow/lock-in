import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8">
      <Link to="/" className="text-sm text-muted hover:text-cream">
        ← Back
      </Link>
      <div className="label-mono mt-10 text-acid">Terms</div>
      <h1 className="mt-3 font-display text-5xl leading-none">Use it like an adult.</h1>
      <div className="mt-8 space-y-6 text-sm leading-7 text-cream/75">
        <p>
          Lock in! is a free beta. It schedules full-screen reminders in your browser. It is not an
          emergency alerting system, a medical device, or a guarantee that you will attend
          anything. Keep a real alarm for the things that truly matter.
        </p>
        <p>
          The web version cannot prevent you from switching apps, closing the tab, or ignoring the
          screen. You are responsible for keeping the app open, granting notification permission,
          and keeping your device awake.
        </p>
        <p>
          Do not use the service to harass people, to store unlawful content, or to attack the
          infrastructure. Calendar feeds and API tokens are your responsibility; revoke anything
          that leaks.
        </p>
        <p>
          The service is provided as-is, without warranties. The operator may change or stop the
          beta at any time. By using it you accept these terms.
        </p>
        <p className="text-xs text-dim">Last updated November 2026.</p>
      </div>
    </div>
  )
}
