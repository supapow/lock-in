import { eq } from 'drizzle-orm'
import { getDb } from './db.ts'
import { userSettings } from '../db/schema.ts'
import { normalizeTimeZone } from '../lib/time.ts'

export interface Settings {
  timezone: string
  leadMinutes: number
  sound: boolean
  pausedUntil: Date | null
}

const DEFAULTS: Settings = {
  timezone: 'UTC',
  leadMinutes: 1,
  sound: true,
  pausedUntil: null,
}

/** Reads the user's settings, creating the row on first use. */
export async function ensureSettings(userId: string): Promise<Settings> {
  const db = getDb()
  const existing = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1)
  if (existing[0]) {
    return {
      timezone: existing[0].timezone,
      leadMinutes: existing[0].leadMinutes,
      sound: existing[0].sound,
      pausedUntil: existing[0].pausedUntil,
    }
  }
  await db
    .insert(userSettings)
    .values({ userId, ...DEFAULTS })
    .onConflictDoNothing()
  return { ...DEFAULTS }
}

export async function updateSettings(
  userId: string,
  patch: Partial<Settings>,
): Promise<Settings> {
  await ensureSettings(userId)
  const values: Record<string, unknown> = { updatedAt: new Date() }
  if (patch.timezone !== undefined) values.timezone = normalizeTimeZone(patch.timezone)
  if (patch.leadMinutes !== undefined) values.leadMinutes = patch.leadMinutes
  if (patch.sound !== undefined) values.sound = patch.sound
  if (patch.pausedUntil !== undefined) values.pausedUntil = patch.pausedUntil
  await getDb().update(userSettings).set(values).where(eq(userSettings.userId, userId))
  return ensureSettings(userId)
}
