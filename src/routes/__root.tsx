import { useEffect } from 'react'
import { HeadContent, Link, Scripts, createRootRoute, useLocation } from '@tanstack/react-router'
import { Show, SignInButton } from '@clerk/tanstack-react-start'
import ClerkProvider from '../integrations/clerk/provider'
import UserMenu from '../integrations/clerk/header-user'
import { BrandLink, Wordmark } from '../components/brand'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: 'Lock in! — the screen you cannot ignore' },
      {
        name: 'description',
        content:
          'Full-screen takeovers for meetings, timers, reminders and messages. Works on Mac, iPhone and iPad. Say “Hey Siri, lock me in at 14.”',
      },
      { name: 'theme-color', content: '#08090a' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
      { name: 'apple-mobile-web-app-title', content: 'Lock in!' },
      { property: 'og:title', content: 'Lock in! — the screen you cannot ignore' },
      {
        property: 'og:description',
        content: 'Meetings, timers, reminders and messages that take over your screen.',
      },
      { property: 'og:type', content: 'website' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', href: '/icons/icon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/icons/icon-180.png' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
    ],
  }),
  shellComponent: RootDocument,
})

function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <BrandLink />
        <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
          <a href="/#how" className="transition-colors hover:text-cream">
            How it works
          </a>
          <a href="/#modes" className="transition-colors hover:text-cream">
            Modes
          </a>
          <a href="/#siri" className="transition-colors hover:text-cream">
            Siri
          </a>
          <a href="/#faq" className="transition-colors hover:text-cream">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button className="hidden h-9 items-center rounded-xs px-3 text-sm text-muted transition-colors hover:text-cream sm:inline-flex">
                Sign in
              </button>
            </SignInButton>
            <SignInButton mode="modal">
              <button className="inline-flex h-9 items-center gap-2 rounded-xs bg-acid px-4 text-sm font-semibold text-black transition-colors hover:bg-acid-deep">
                Get locked in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <Link
              to="/app"
              className="inline-flex h-9 items-center gap-2 rounded-xs bg-acid px-4 text-sm font-semibold text-black transition-colors hover:bg-acid-deep"
            >
              Open app
            </Link>
            <UserMenu />
          </Show>
        </div>
      </div>
    </header>
  )
}

function AppHeader() {
  const pathname = useLocation({ select: (state) => state.pathname })
  const links = [
    { to: '/app', label: 'Dashboard' },
    { to: '/app/calendar', label: 'Calendar' },
    { to: '/app/settings', label: 'Settings' },
  ] as const
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <div className="flex items-center gap-6">
          <BrandLink />
          <nav className="hidden items-center gap-1 sm:flex">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`rounded-xs px-3 py-2 text-sm transition-colors ${
                  pathname === link.to
                    ? 'bg-surface-2 text-cream'
                    : 'text-muted hover:text-cream'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/demo"
            className="hidden h-9 items-center rounded-xs border border-line px-3 text-xs text-muted transition-colors hover:border-acid/50 hover:text-cream sm:inline-flex"
          >
            Preview a lock in
          </Link>
          <UserMenu />
        </div>
      </div>
      <div className="border-t border-line sm:hidden">
        <nav className="mx-auto flex w-full max-w-6xl items-center px-3">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`flex-1 border-b-2 py-2.5 text-center text-xs transition-colors ${
                pathname === link.to
                  ? 'border-acid text-cream'
                  : 'border-transparent text-muted'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 sm:grid-cols-[1fr_auto] sm:px-8">
        <div>
          <div className="flex items-center gap-2">
            <Wordmark />
          </div>
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted">
            A full-screen takeover for the things you cannot miss. Built for people who are
            excellent at everything except noticing the time.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm sm:justify-end">
          <div className="space-y-2">
            <div className="label-mono text-dim">Product</div>
            <Link to="/app" className="block text-muted hover:text-cream">
              Dashboard
            </Link>
            <Link to="/app/calendar" className="block text-muted hover:text-cream">
              Calendar
            </Link>
            <Link to="/demo" className="block text-muted hover:text-cream">
              Demo
            </Link>
          </div>
          <div className="space-y-2">
            <div className="label-mono text-dim">Legal</div>
            <Link to="/privacy" className="block text-muted hover:text-cream">
              Privacy
            </Link>
            <Link to="/terms" className="block text-muted hover:text-cream">
              Terms
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-line px-5 py-4 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
          <p className="label-mono text-dim">© {new Date().getFullYear()} Lock in!</p>
          <p className="label-mono text-dim">Mac · iPhone · iPad · no install required</p>
        </div>
      </div>
    </footer>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const pathname = useLocation({ select: (state) => state.pathname })
  const immersive =
    pathname.startsWith('/lock/') || pathname === '/demo' || pathname.startsWith('/api/')
  const app = pathname === '/app' || pathname.startsWith('/app/')

  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-ink text-cream antialiased">
        <ClerkProvider>
          {immersive ? null : app ? <AppHeader /> : <MarketingHeader />}
          <main className={immersive ? '' : 'min-h-[calc(100dvh-8rem)]'}>{children}</main>
          {immersive ? null : <Footer />}
        </ClerkProvider>
        <Scripts />
      </body>
    </html>
  )
}
