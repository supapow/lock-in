import { and, eq, gte, notInArray, sql } from 'drizzle-orm'
import { getDb } from './db.ts'
import { ensureSettings } from './settings.ts'
import { calendarFeeds, lockins } from '../db/schema.ts'
import { assertPublicUrl } from './url-guard.ts'
import { parseIcs } from '../lib/ics.ts'

const MAX_ICS_BYTES = 2_000_000
const HORIZON_DAYS = 45

/** Server-only: fetch a public iCal feed, following redirects safely. */
export async function fetchIcs(rawUrl: string): Promise<string> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)
  let current = rawUrl
  try {
    for (let hop = 0; hop < 4; hop += 1) {
      const url = await assertPublicUrl(current)
      const response = await fetch(url, {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5',
          'user-agent': 'LockIn/0.1 (+https://github.com/supapow/lock-in)',
        },
      })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location) throw new Error('The calendar feed redirected nowhere.')
        current = new URL(location, url).toString()
        continue
      }
      if (!response.ok) throw new Error(`The calendar feed returned HTTP ${response.status}.`)
      const declared = Number(response.headers.get('content-length') ?? 0)
      if (declared > MAX_ICS_BYTES) throw new Error('That calendar feed is too large (over 2 MB).')
      const text = await response.text()
      if (text.length > MAX_ICS_BYTES) throw new Error('That calendar feed is too large (over 2 MB).')
      if (!/BEGIN:VCALENDAR/i.test(text)) {
        throw new Error('That URL did not return an iCalendar feed.')
      }
      return text
    }
    throw new Error('The calendar feed redirected too many times.')
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('The calendar feed took too long to respond.')
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

/** Imports the next 45 days of meetings as lock ins, idempotently. */
export async function syncFeed(userId: string, feedId: string) {
  const db = getDb()
  const [feed] = await db
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.id, feedId), eq(calendarFeeds.userId, userId)))
    .limit(1)
  if (!feed) throw new Error('Calendar not found.')

  const settings = await ensureSettings(userId)
  try {
    const text = await fetchIcs(feed.icsUrl)
    const events = parseIcs(text, {
      timeZone: settings.timezone,
      horizonDays: HORIZON_DAYS,
    }).filter((event) => !event.allDay)

    const now = new Date()
    const rows = events.slice(0, 400).map((event) => ({
      id: crypto.randomUUID(),
      userId,
      kind: 'meeting',
      title: event.summary.slice(0, 160),
      body:
        [event.location, event.description].filter(Boolean).join('\n\n').slice(0, 4000) || null,
      joinUrl: event.joinUrl,
      fireAt: new Date(event.start.getTime() - settings.leadMinutes * 60_000),
      startsAt: event.start,
      endsAt: event.end,
      status: 'scheduled',
      source: 'calendar',
      sourceEventUid: event.uid.slice(0, 500),
      calendarFeedId: feed.id,
      updatedAt: now,
    }))

    if (rows.length) {
      await db
        .insert(lockins)
        .values(rows)
        .onConflictDoUpdate({
          target: [lockins.userId, lockins.sourceEventUid],
          set: {
            title: sql`excluded.title`,
            body: sql`excluded.body`,
            joinUrl: sql`excluded.join_url`,
            fireAt: sql`excluded.fire_at`,
            startsAt: sql`excluded.starts_at`,
            endsAt: sql`excluded.ends_at`,
            calendarFeedId: sql`excluded.calendar_feed_id`,
            updatedAt: now,
          },
          // A snooze is the user's decision; re-syncing must not undo it.
          setWhere: sql`${lockins.status} = 'scheduled'`,
        })
    }

    const keep = rows.map((row) => row.sourceEventUid).filter((uid): uid is string => Boolean(uid))
    await db
      .delete(lockins)
      .where(
        and(
          eq(lockins.userId, userId),
          eq(lockins.calendarFeedId, feed.id),
          eq(lockins.status, 'scheduled'),
          gte(lockins.fireAt, now),
          keep.length ? notInArray(lockins.sourceEventUid, keep) : sql`true`,
        ),
      )

    await db
      .update(calendarFeeds)
      .set({ lastSyncedAt: now, lastError: null })
      .where(eq(calendarFeeds.id, feed.id))

    return { added: rows.length, feedId: feed.id }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not read that calendar.'
    await db
      .update(calendarFeeds)
      .set({ lastError: message.slice(0, 500), lastSyncedAt: new Date() })
      .where(eq(calendarFeeds.id, feed.id))
    throw new Error(message)
  }
}
