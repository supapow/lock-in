import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, eq, gte, inArray } from 'drizzle-orm'
import { getDb } from './db.ts'
import { requireActiveViewer } from './auth.ts'
import { calendarFeeds, lockins } from '../db/schema.ts'

const COLORS = ['#d8ff3e', '#ff3b30', '#4fb8b2', '#ffb01f', '#a78bfa', '#38bdf8']

export const listFeedsFn = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await requireActiveViewer()
  return getDb()
    .select({
      id: calendarFeeds.id,
      name: calendarFeeds.name,
      color: calendarFeeds.color,
      enabled: calendarFeeds.enabled,
      lastSyncedAt: calendarFeeds.lastSyncedAt,
      lastError: calendarFeeds.lastError,
    })
    .from(calendarFeeds)
    .where(eq(calendarFeeds.userId, viewer.id))
    .orderBy(calendarFeeds.createdAt)
})

const addFeedInput = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().trim().url().max(2000),
})

export const addFeedFn = createServerFn({ method: 'POST' })
  .validator(addFeedInput)
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const { syncFeed } = await import('./calendar-core.ts')
    const existing = await getDb()
      .select({ id: calendarFeeds.id })
      .from(calendarFeeds)
      .where(eq(calendarFeeds.userId, viewer.id))
    const id = crypto.randomUUID()
    await getDb().insert(calendarFeeds).values({
      id,
      userId: viewer.id,
      name: data.name,
      icsUrl: data.url,
      color: COLORS[existing.length % COLORS.length],
    })
    try {
      // The first sync doubles as validation: a bad URL removes the feed again.
      return await syncFeed(viewer.id, id)
    } catch (error) {
      await getDb()
        .delete(calendarFeeds)
        .where(and(eq(calendarFeeds.id, id), eq(calendarFeeds.userId, viewer.id)))
      throw error
    }
  })

export const syncFeedFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const { syncFeed } = await import('./calendar-core.ts')
    return syncFeed(viewer.id, data.id)
  })

export const syncAllFeedsFn = createServerFn({ method: 'POST' }).handler(async () => {
  const viewer = await requireActiveViewer()
  const { syncFeed } = await import('./calendar-core.ts')
  const feeds = await getDb()
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.userId, viewer.id), eq(calendarFeeds.enabled, true)))
  // Fetch feeds in parallel so a Vercel request stays inside its duration cap.
  const results = await Promise.all(
    feeds.map(async (feed) => {
      try {
        return await syncFeed(viewer.id, feed.id)
      } catch (error) {
        return {
          feedId: feed.id,
          error: error instanceof Error ? error.message : 'Sync failed.',
        }
      }
    }),
  )
  return results
})

export const deleteFeedFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    await getDb()
      .delete(lockins)
      .where(
        and(
          eq(lockins.userId, viewer.id),
          eq(lockins.calendarFeedId, data.id),
          inArray(lockins.status, ['scheduled']),
          gte(lockins.fireAt, new Date()),
        ),
      )
    await getDb()
      .delete(calendarFeeds)
      .where(and(eq(calendarFeeds.id, data.id), eq(calendarFeeds.userId, viewer.id)))
    return { ok: true }
  })
