import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, desc, eq, gte, inArray } from 'drizzle-orm'
import { getDb } from './db.ts'
import { requireActiveViewer } from './auth.ts'
import { ensureSettings, updateSettings } from './settings.ts'
import { auditLog, calendarFeeds, lockins } from '../db/schema.ts'
import { isLockInKind, safeJoinUrl, type LockInKind } from '../lib/lockin.ts'
import { normalizeTimeZone, parseWhen } from '../lib/time.ts'

const kindSchema = z.enum(['meeting', 'timer', 'text', 'reminder'])

export const listLockinsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await requireActiveViewer()
  const now = new Date()
  return getDb()
    .select()
    .from(lockins)
    .where(
      and(
        eq(lockins.userId, viewer.id),
        gte(lockins.fireAt, new Date(now.getTime() - 2 * 60 * 60_000)),
        inArray(lockins.status, ['scheduled', 'snoozed', 'fired']),
      ),
    )
    .orderBy(lockins.fireAt)
    .limit(100)
})

export const getDashboardFn = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await requireActiveViewer()
  const settings = await ensureSettings(viewer.id)
  const db = getDb()
  const now = new Date()

  const [upcoming, recent, feeds] = await Promise.all([
    db
      .select()
      .from(lockins)
      .where(
        and(
          eq(lockins.userId, viewer.id),
          gte(lockins.fireAt, new Date(now.getTime() - 2 * 60 * 60_000)),
          inArray(lockins.status, ['scheduled', 'snoozed', 'fired']),
        ),
      )
      .orderBy(lockins.fireAt)
      .limit(100),
    db
      .select()
      .from(lockins)
      .where(
        and(
          eq(lockins.userId, viewer.id),
          eq(lockins.status, 'done'),
          gte(lockins.dismissedAt, new Date(now.getTime() - 24 * 60 * 60_000)),
        ),
      )
      .orderBy(desc(lockins.dismissedAt))
      .limit(6),
    db.select().from(calendarFeeds).where(eq(calendarFeeds.userId, viewer.id)).orderBy(calendarFeeds.createdAt),
  ])

  return {
    viewer,
    settings,
    upcoming,
    recent,
    feeds: feeds.map((feed) => ({
      id: feed.id,
      name: feed.name,
      color: feed.color,
      enabled: feed.enabled,
      lastSyncedAt: feed.lastSyncedAt,
      lastError: feed.lastError,
    })),
    now,
  }
})

const createInput = z.object({
  kind: kindSchema,
  title: z.string().trim().min(1).max(160).optional(),
  body: z.string().trim().max(4000).optional(),
  joinUrl: z.string().trim().max(2000).optional(),
  when: z.string().trim().max(120).optional(),
  fireAt: z.string().datetime({ offset: true }).optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  minutes: z.number().int().min(1).max(1440).optional(),
})

const DEFAULT_TITLES: Record<LockInKind, string> = {
  meeting: 'Meeting',
  timer: 'Focus timer',
  text: 'Read this',
  reminder: 'Reminder',
}

export const createLockinFn = createServerFn({ method: 'POST' })
  .validator(createInput)
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const settings = await ensureSettings(viewer.id)
    const now = new Date()

    let fireAt: Date
    if (data.minutes) {
      fireAt = new Date(now.getTime() + data.minutes * 60_000)
    } else if (data.fireAt) {
      fireAt = new Date(data.fireAt)
    } else if (data.when) {
      fireAt = parseWhen(data.when, { now, timeZone: settings.timezone })
    } else {
      throw new Error('Pick a time for this lock in.')
    }

    if (Number.isNaN(fireAt.getTime())) throw new Error('That time is not valid.')
    if (fireAt.getTime() < now.getTime() - 5 * 60_000) {
      throw new Error('That time is in the past. Pick a future time.')
    }
    if (fireAt.getTime() > now.getTime() + 2 * 365 * 86_400_000) {
      throw new Error('That is too far away. Keep it within two years.')
    }

    const kind = data.kind
    const joinUrl = kind === 'meeting' ? safeJoinUrl(data.joinUrl) : null
    const startsAt = data.startsAt ? new Date(data.startsAt) : kind === 'meeting' ? fireAt : null

    const id = crypto.randomUUID()
    const [row] = await getDb()
      .insert(lockins)
      .values({
        id,
        userId: viewer.id,
        kind,
        title: data.title?.trim() || DEFAULT_TITLES[kind],
        body: data.body?.trim() || null,
        joinUrl,
        fireAt,
        startsAt,
        status: 'scheduled',
        source: 'manual',
      })
      .returning()

    await getDb().insert(auditLog).values({
      id: crypto.randomUUID(),
      userId: viewer.id,
      action: 'lockin.created',
      detail: JSON.stringify({ id, kind, fireAt: fireAt.toISOString() }),
    })

    return row
  })

export const getLockinFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const [row] = await getDb()
      .select()
      .from(lockins)
      .where(and(eq(lockins.id, data.id), eq(lockins.userId, viewer.id)))
      .limit(1)
    if (!row) throw new Error('NOT_FOUND')
    return row
  })

export const getLockinScreenFn = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const [row] = await getDb()
      .select()
      .from(lockins)
      .where(and(eq(lockins.id, data.id), eq(lockins.userId, viewer.id)))
      .limit(1)
    if (!row) throw new Error('NOT_FOUND')
    const settings = await ensureSettings(viewer.id)
    return { lock: row, settings }
  })

const statusInput = z.object({
  id: z.string().uuid(),
  action: z.enum(['fire', 'dismiss', 'snooze', 'cancel', 'restore']),
  minutes: z.number().int().min(1).max(180).optional(),
})

export const setLockinStatusFn = createServerFn({ method: 'POST' })
  .validator(statusInput)
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const now = new Date()
    const owned = and(eq(lockins.id, data.id), eq(lockins.userId, viewer.id))

    if (data.action === 'snooze') {
      const minutes = data.minutes ?? 5
      const until = new Date(now.getTime() + minutes * 60_000)
      const [row] = await getDb()
        .update(lockins)
        .set({
          status: 'snoozed',
          fireAt: until,
          snoozedUntil: until,
          dismissedAt: null,
          updatedAt: now,
        })
        .where(owned)
        .returning()
      return row ?? null
    }

    const patch =
      data.action === 'fire'
        ? { status: 'fired', firedAt: now, updatedAt: now }
        : data.action === 'dismiss'
          ? { status: 'done', dismissedAt: now, updatedAt: now }
          : data.action === 'cancel'
            ? { status: 'cancelled', updatedAt: now }
            : { status: 'scheduled', dismissedAt: null, updatedAt: now }

    const [row] = await getDb().update(lockins).set(patch).where(owned).returning()
    return row ?? null
  })

export const deleteLockinFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    await getDb()
      .delete(lockins)
      .where(and(eq(lockins.id, data.id), eq(lockins.userId, viewer.id)))
    return { ok: true }
  })

const settingsInput = z.object({
  timezone: z.string().max(80).optional(),
  leadMinutes: z.number().int().min(0).max(60).optional(),
  sound: z.boolean().optional(),
  pausedUntil: z.string().datetime({ offset: true }).nullable().optional(),
})

export const updateSettingsFn = createServerFn({ method: 'POST' })
  .validator(settingsInput)
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    return updateSettings(viewer.id, {
      timezone: data.timezone ? normalizeTimeZone(data.timezone) : undefined,
      leadMinutes: data.leadMinutes,
      sound: data.sound,
      pausedUntil: data.pausedUntil === undefined ? undefined : data.pausedUntil ? new Date(data.pausedUntil) : null,
    })
  })

/** Used by the dashboard clock to keep the client from trusting its own drift. */
export const getServerTimeFn = createServerFn({ method: 'GET' }).handler(async () => {
  await requireActiveViewer()
  return { now: new Date().toISOString() }
})

export function isKind(value: unknown): value is LockInKind {
  return isLockInKind(value)
}
