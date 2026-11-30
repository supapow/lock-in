import type { lockins } from '#/db/schema'

export type LockInRow = typeof lockins.$inferSelect

export interface LockInView {
  id: string
  kind: string
  title: string
  body: string | null
  joinUrl: string | null
  fireAt: Date
  startsAt: Date | null
  endsAt: Date | null
  status: string
  source: string
}
