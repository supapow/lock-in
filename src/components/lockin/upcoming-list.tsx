import { useState } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  ArrowUpRight,
  CalendarDays,
  Eye,
  MessageSquare,
  Mic,
  Timer,
  Trash2,
} from 'lucide-react'
import { deleteLockinFn, setLockinStatusFn } from '#/server/lockins'
import { kindInfo } from '#/lib/lockin'
import { formatClock, formatDay } from '#/lib/time'
import { cn } from '#/lib/utils'
import type { LockInRow } from './types'

const ICONS = {
  meeting: CalendarDays,
  timer: Timer,
  text: MessageSquare,
  reminder: Mic,
} as const

function RowActions({
  row,
  onBusy,
  busy,
  onRemoved,
}: {
  row: LockInRow
  busy: boolean
  onBusy: (value: boolean) => void
  onRemoved: () => void
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const cancel = useServerFn(setLockinStatusFn)
  const remove = useServerFn(deleteLockinFn)

  async function handleRemove() {
    if (!window.confirm(`Remove “${row.title}” from the schedule?`)) return
    onBusy(true)
    try {
      if (row.source === 'calendar') {
        await cancel({ data: { id: row.id, action: 'cancel' } })
      } else {
        await remove({ data: { id: row.id } })
      }
      await router.invalidate()
      onRemoved()
    } finally {
      onBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-1">
      {row.kind === 'meeting' && row.joinUrl ? (
        <a
          href={row.joinUrl}
          target="_blank"
          rel="noreferrer"
          className="grid size-8 place-items-center rounded-xs text-muted transition-colors hover:bg-surface-2 hover:text-acid"
          aria-label="Open meeting link"
        >
          <ArrowUpRight className="size-4" />
        </a>
      ) : null}
      <button
        type="button"
        onClick={() => void navigate({ to: '/lock/$id', params: { id: row.id }, search: { preview: true } })}
        className="grid size-8 place-items-center rounded-xs text-muted transition-colors hover:bg-surface-2 hover:text-cream"
        aria-label="Preview takeover"
      >
        <Eye className="size-4" />
      </button>
      <button
        type="button"
        onClick={handleRemove}
        disabled={busy}
        className="grid size-8 place-items-center rounded-xs text-dim transition-colors hover:bg-signal/10 hover:text-signal disabled:opacity-40"
        aria-label="Remove lock in"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  )
}

export function UpcomingList({
  items,
  timezone,
}: {
  items: LockInRow[]
  timezone: string
}) {
  const [busyId, setBusyId] = useState<string | null>(null)
  if (!items.length) {
    return (
      <div className="border border-dashed border-line bg-surface/40 p-8 text-center">
        <div className="mx-auto grid size-10 place-items-center border border-line text-muted">
          <CalendarDays className="size-4" />
        </div>
        <p className="mt-3 text-sm font-medium">Nothing scheduled.</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          That is either very disciplined or very optimistic.
        </p>
      </div>
    )
  }

  const now = new Date()
  const groups = new Map<string, LockInRow[]>()
  for (const row of items) {
    const day = formatDay(new Date(row.fireAt), timezone, now)
    groups.set(day, [...(groups.get(day) ?? []), row])
  }

  return (
    <div className="space-y-7">
      {[...groups.entries()].map(([day, rows]) => (
        <div key={day}>
          <div className="mb-2 flex items-center gap-3">
            <div className="label-mono text-muted">{day}</div>
            <div className="h-px flex-1 bg-line" />
            <div className="label-mono text-dim">{rows.length}</div>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {rows.map((row) => {
              const Icon = ICONS[row.kind as keyof typeof ICONS] ?? Mic
              const info = kindInfo(row.kind)
              const time = formatClock(new Date(row.kind === 'meeting' && row.startsAt ? row.startsAt : row.fireAt), timezone)
              return (
                <li
                  key={row.id}
                  className={cn(
                    'group flex items-center gap-3 py-3.5 transition-colors hover:bg-surface/60 sm:gap-4',
                    row.status === 'fired' && 'bg-signal/5',
                  )}
                >
                  <div className="w-12 shrink-0 font-mono text-sm tabular-nums text-cream/80 sm:w-14">
                    {time}
                  </div>
                  <div className="grid size-8 shrink-0 place-items-center border border-line text-muted group-hover:border-line-strong group-hover:text-acid">
                    <Icon className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-medium">{row.title}</span>
                      {row.status === 'fired' ? (
                        <span className="label-mono shrink-0 border border-signal/40 bg-signal/10 px-1.5 py-0.5 text-signal">
                          Due
                        </span>
                      ) : null}
                      {row.source === 'calendar' ? (
                        <span className="label-mono hidden shrink-0 text-dim sm:inline">Cal</span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-dim">
                      <span>{info.label}</span>
                      {row.body ? (
                        <>
                          <span>·</span>
                          <span className="truncate">{row.body.split('\n')[0]}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <RowActions
                    row={row}
                    busy={busyId === row.id}
                    onBusy={(value) => setBusyId(value ? row.id : null)}
                    onRemoved={() => {}}
                  />
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function RecentList({ items, timezone }: { items: LockInRow[]; timezone: string }) {
  if (!items.length) {
    return <p className="text-sm text-muted">No takeovers dismissed in the last 24 hours.</p>
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((row) => (
        <li key={row.id} className="flex items-center gap-3 py-2.5">
          <span className="w-14 shrink-0 font-mono text-xs text-dim">
            {formatClock(new Date(row.dismissedAt ?? row.fireAt), timezone)}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-cream/70">{row.title}</span>
          <span className="label-mono text-dim">Done</span>
        </li>
      ))}
    </ul>
  )
}
