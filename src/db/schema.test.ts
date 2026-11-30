import { describe, expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { eq } from 'drizzle-orm'
import * as schema from './schema.ts'

function migrationSql(): string {
  const dir = new URL('../../drizzle/', import.meta.url)
  const files = readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
  return files
    .map((file) => readFileSync(new URL(file, dir), 'utf8'))
    .join('\n')
    .split('--> statement-breakpoint')
    .join('\n')
}

async function freshDb() {
  const client = await PGlite.create()
  await client.exec(migrationSql())
  return { client, db: drizzle(client, { schema }) }
}

describe('lock in schema', () => {
  test('scopes lock ins per user and cascades deletes', async () => {
    const { client, db } = await freshDb()
    await db.insert(schema.users).values([
      { id: 'user_a', email: 'a@example.com', name: 'Ada' },
      { id: 'user_b', email: 'b@example.com', name: 'Linus' },
    ])
    const fireAt = new Date('2026-12-01T13:00:00.000Z')
    await db.insert(schema.lockins).values([
      { id: 'lock_a', userId: 'user_a', title: 'A', fireAt },
      { id: 'lock_b', userId: 'user_b', title: 'B', fireAt },
    ])

    const mine = await db
      .select()
      .from(schema.lockins)
      .where(eq(schema.lockins.userId, 'user_a'))
    expect(mine.map((row) => row.title)).toEqual(['A'])

    await db.delete(schema.users).where(eq(schema.users.id, 'user_a'))
    const remaining = await db.select().from(schema.lockins)
    expect(remaining.map((row) => row.title)).toEqual(['B'])

    await client.close()
  })

  test('deduplicates imported calendar occurrences but allows many manual rows', async () => {
    const { client, db } = await freshDb()
    await db.insert(schema.users).values({ id: 'user_a' })
    const base = {
      userId: 'user_a',
      title: 'Standup',
      fireAt: new Date('2026-12-01T13:00:00.000Z'),
      sourceEventUid: 'event#2026-12-01T13:00:00.000Z',
    }
    await db.insert(schema.lockins).values({ id: 'one', ...base })

    let rejected = false
    try {
      await db.insert(schema.lockins).values({ id: 'two', ...base })
    } catch {
      rejected = true
    }
    expect(rejected).toBe(true)

    await db.insert(schema.lockins).values([
      { id: 'manual_a', userId: 'user_a', title: 'Manual A', fireAt: base.fireAt },
      { id: 'manual_b', userId: 'user_a', title: 'Manual B', fireAt: base.fireAt },
    ])
    const rows = await db.select().from(schema.lockins)
    expect(rows).toHaveLength(3)
    await client.close()
  })

  test('stores pacing settings and hashed API tokens', async () => {
    const { client, db } = await freshDb()
    await db.insert(schema.users).values({ id: 'user_a' })
    await db.insert(schema.userSettings).values({
      userId: 'user_a',
      timezone: 'Europe/Stockholm',
      leadMinutes: 5,
      pausedUntil: new Date('2026-12-01T00:00:00.000Z'),
    })
    await db.insert(schema.apiTokens).values({
      id: 'token_1',
      userId: 'user_a',
      prefix: 'lk_abcd…wxyz',
      tokenHash: 'a'.repeat(64),
    })

    const [settings] = await db.select().from(schema.userSettings)
    expect(settings.timezone).toBe('Europe/Stockholm')
    expect(settings.leadMinutes).toBe(5)

    let duplicateRejected = false
    try {
      await db.insert(schema.apiTokens).values({
        id: 'token_2',
        userId: 'user_a',
        prefix: 'lk_efgh…wxyz',
        tokenHash: 'a'.repeat(64),
      })
    } catch {
      duplicateRejected = true
    }
    expect(duplicateRejected).toBe(true)
    await client.close()
  })
})
