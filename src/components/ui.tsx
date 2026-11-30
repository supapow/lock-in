import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cn } from '#/lib/utils'

type Variant = 'acid' | 'outline' | 'ghost' | 'danger' | 'dark'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  acid: 'bg-acid text-black hover:bg-acid-deep disabled:hover:bg-acid',
  outline: 'border border-line-strong bg-transparent text-cream hover:border-acid/70 hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-cream',
  danger: 'bg-signal text-white hover:bg-red-600',
  dark: 'bg-surface-2 text-cream hover:bg-[#1f2324]',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-sm',
}

export function Button({
  variant = 'acid',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-xs font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  )
}

export function LinkButton({
  children,
  className,
  variant = 'acid',
  size = 'md',
  href,
  target,
}: {
  children: ReactNode
  className?: string
  variant?: Variant
  size?: Size
  href: string
  target?: string
}) {
  return (
    <a
      href={href}
      target={target}
      rel={target === '_blank' ? 'noreferrer' : undefined}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-xs font-semibold transition-colors duration-150',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    >
      {children}
    </a>
  )
}

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'section' | 'article' | 'li'
}) {
  return <Tag className={cn('border border-line bg-surface', className)}>{children}</Tag>
}

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('label-mono text-muted', className)}>{children}</div>
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className="label-mono mb-2 block text-muted">{label}</span>
      {children}
      {hint ? <span className="mt-2 block text-xs leading-5 text-dim">{hint}</span> : null}
    </label>
  )
}

const CONTROL =
  'w-full rounded-xs border border-line bg-ink px-3 text-sm text-cream placeholder:text-dim transition-colors focus:border-acid/70 focus:outline-none disabled:opacity-50'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CONTROL, 'h-10', className)} {...props} />
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CONTROL, 'min-h-24 resize-y py-2.5', className)} {...props} />
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(CONTROL, 'h-10 appearance-none pr-8', className)} {...props}>
      {children}
    </select>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
        checked ? 'border-acid bg-acid' : 'border-line-strong bg-surface-2',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 size-4 rounded-full transition-transform',
          checked ? 'left-0.5 translate-x-5 bg-black' : 'left-0.5 bg-muted',
        )}
      />
    </button>
  )
}

export function StatusPill({ children, tone = 'muted' }: { children: ReactNode; tone?: 'acid' | 'muted' | 'signal' | 'amber' }) {
  const tones = {
    acid: 'border-acid/40 bg-acid/10 text-acid',
    muted: 'border-line bg-surface-2 text-muted',
    signal: 'border-signal/40 bg-signal/10 text-signal',
    amber: 'border-amber/40 bg-amber/10 text-amber',
  }
  return (
    <span
      className={cn(
        'label-mono inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1',
        tones[tone],
      )}
    >
      {children}
    </span>
  )
}
