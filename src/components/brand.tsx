import { Link } from '@tanstack/react-router'
import { cn } from '#/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('size-9', className)} aria-hidden="true">
      <rect width="40" height="40" fill="#d8ff3e" />
      <rect x="7" y="8" width="9" height="24" fill="#08090a" />
      <rect x="7" y="26" width="17" height="6" fill="#08090a" />
      <rect x="29" y="8" width="5" height="15" fill="#ff3b30" />
      <rect x="29" y="27" width="5" height="5" fill="#ff3b30" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-display text-2xl leading-none tracking-tight', className)}>
      Lock in<span className="text-acid">!</span>
    </span>
  )
}

export function BrandLink({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" onClick={onClick} className="group flex items-center gap-2.5">
      <LogoMark className="size-8 transition-transform duration-200 group-hover:-rotate-3" />
      <Wordmark />
    </Link>
  )
}
