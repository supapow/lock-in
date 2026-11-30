import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { getDb } from './db.ts'
import { requireActiveViewer } from './auth.ts'
import { apiTokens, auditLog } from '../db/schema.ts'

const TOKEN_PREFIX = 'lk_'

/** SHA-256 via Web Crypto so this module stays safe if a bundler sees it. */
export async function hashToken(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function makeToken() {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  const body = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  const raw = `${TOKEN_PREFIX}${body}`
  return { raw, prefix: `${raw.slice(0, 7)}…${raw.slice(-4)}`, }
}

export async function resolveToken(raw: string): Promise<{ userId: string; tokenId: string } | null> {
  if (!raw.startsWith(TOKEN_PREFIX) || raw.length < 20) return null
  const db = getDb()
  const hash = await hashToken(raw)
  const [row] = await db
    .select()
    .from(apiTokens)
    .where(and(eq(apiTokens.tokenHash, hash), isNull(apiTokens.revokedAt)))
    .limit(1)
  if (!row) return null
  await db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, row.id))
  return { userId: row.userId, tokenId: row.id }
}

export const listTokensFn = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await requireActiveViewer()
  return getDb()
    .select({
      id: apiTokens.id,
      label: apiTokens.label,
      prefix: apiTokens.prefix,
      lastUsedAt: apiTokens.lastUsedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, viewer.id), isNull(apiTokens.revokedAt)))
    .orderBy(desc(apiTokens.createdAt))
})

export const createTokenFn = createServerFn({ method: 'POST' })
  .validator(z.object({ label: z.string().trim().min(1).max(60).default('Siri') }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    const active = await getDb()
      .select({ id: apiTokens.id })
      .from(apiTokens)
      .where(and(eq(apiTokens.userId, viewer.id), isNull(apiTokens.revokedAt)))
    if (active.length >= 10) throw new Error('Revoke an old token first (10 token limit).')
    const token = makeToken()
    const id = crypto.randomUUID()
    await getDb().insert(apiTokens).values({
      id,
      userId: viewer.id,
      label: data.label,
      prefix: token.prefix,
      tokenHash: await hashToken(token.raw),
    })
    await getDb().insert(auditLog).values({
      id: crypto.randomUUID(),
      userId: viewer.id,
      action: 'api_token.created',
      detail: JSON.stringify({ id, label: data.label }),
    })
    return { id, label: data.label, prefix: token.prefix, token: token.raw }
  })

export const revokeTokenFn = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const viewer = await requireActiveViewer()
    await getDb()
      .update(apiTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(apiTokens.id, data.id), eq(apiTokens.userId, viewer.id)))
    return { ok: true }
  })
