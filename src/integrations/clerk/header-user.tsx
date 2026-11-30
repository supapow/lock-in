import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useClerk, useUser } from '@clerk/tanstack-react-start'
import { CalendarDays, ChevronDown, LogOut, Settings, LayoutDashboard } from 'lucide-react'

export default function UserMenu() {
  const { user } = useUser()
  const { signOut } = useClerk()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])

  if (!user) return null
  const initials = (user.firstName?.[0] ?? user.username?.[0] ?? 'U').toUpperCase()
  const name = user.fullName ?? user.username ?? 'Account'
  const email = user.primaryEmailAddress?.emailAddress

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-xs border border-line bg-surface p-0.5 pr-2 text-sm transition-colors hover:border-line-strong"
        aria-label="Account menu"
        aria-expanded={open}
      >
        {user.imageUrl ? (
          <img src={user.imageUrl} alt="" className="size-8 object-cover" />
        ) : (
          <span className="grid size-8 place-items-center bg-acid text-xs font-bold text-black">
            {initials}
          </span>
        )}
        <ChevronDown className={`size-3.5 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-50 w-64 border border-line bg-surface shadow-2xl">
          <div className="border-b border-line px-4 py-3">
            <div className="truncate text-sm font-medium">{name}</div>
            {email ? <div className="mt-0.5 truncate text-xs text-muted">{email}</div> : null}
          </div>
          <div className="p-1.5">
            <Link
              to="/app"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-cream/80 hover:bg-surface-2 hover:text-cream"
            >
              <LayoutDashboard className="size-4" /> Dashboard
            </Link>
            <Link
              to="/app/calendar"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-cream/80 hover:bg-surface-2 hover:text-cream"
            >
              <CalendarDays className="size-4" /> Calendar
            </Link>
            <Link
              to="/app/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xs px-3 py-2 text-sm text-cream/80 hover:bg-surface-2 hover:text-cream"
            >
              <Settings className="size-4" /> Settings
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                void signOut({ redirectUrl: '/' })
              }}
              className="flex w-full items-center gap-2 rounded-xs px-3 py-2 text-left text-sm text-cream/80 hover:bg-surface-2 hover:text-signal"
            >
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
