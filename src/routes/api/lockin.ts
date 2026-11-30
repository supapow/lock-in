import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '#/server/db.ts'
import { resolveToken } from '#/server/tokens.ts'
import { ensureSettings } from '#/server/settings.ts'
import { auditLog, lockins, users } from '#/db/schema.ts'
import { isLockInKind, safeJoinUrl, type LockInKind } from '#/lib/lockin.ts'
import { formatDateTime, parseWhen } from '#/lib/time.ts'

const bodySchema = z.object({
  token: z.string().min(20).optional(),
  kind: z.enum(['meeting', 'timer', 'text', 'reminder']).optional(),
  title: z.string().trim().max(160).optional(),
  text: z.string().trim().max(4000).optional(),
  body: z.string().trim().max(4000).optional(),
  url: z.string().trim().max(2000).optional(),
  joinUrl: z.string().trim().max(2000).optional(),
  at: z.string().trim().max(120).optional(),
  when: z.string().trim().max(120).optional(),
  in: z.string().trim().max(40).optional(),
  minutes: z.number().int().min(1).max(1440).optional(),
})

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

function bearer(request: Request, url: URL): string | null {
  const header = request.headers.get('authorization')
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim()
  return url.searchParams.get('token')
}

async function currentUser(token: string | null) {
  if (!token) return null
  const resolved = await resolveToken(token)
  if (!resolved) return null
  const [user] = await getDb().select().from(users).where(eq(users.id, resolved.userId)).limit(1)
  return { id: resolved.userId, name: user?.name ?? null }
}

const DEFAULT_TITLES: Record<LockInKind, string> = {
  meeting: 'Meeting',
  timer: 'Focus timer',
  text: 'Read this',
  reminder: 'Reminder',
}

export async function createFromInput(
  userId: string,
  input: z.infer<typeof bodySchema>,
): Promise<{ id: string; kind: LockInKind; title: string; fireAt: string; human: string }> {
  const settings = await ensureSettings(userId)
  const now = new Date()
  const kind: LockInKind = input.kind && isLockInKind(input.kind) ? input.kind : 'reminder'
  const phrase = input.at ?? input.when ?? (input.in ? `in ${input.in}` : undefined)
  const text = input.text ?? input.body

  let fireAt: Date
  if (input.minutes) {
    fireAt = new Date(now.getTime() + input.minutes * 60_000)
  } else if (phrase) {
    fireAt = parseWhen(phrase, { now, timeZone: settings.timezone })
  } else {
    throw new Error('Tell me when to lock you in: pass "at", "in" or "minutes".')
  }
  if (fireAt.getTime() < now.getTime() - 60_000) {
    throw new Error('That time is in the past.')
  }

  const title = input.title?.trim() || text?.slice(0, 80) || DEFAULT_TITLES[kind]
  const joinUrl = kind === 'meeting' ? safeJoinUrl(input.url ?? input.joinUrl) : null
  const id = crypto.randomUUID()

  await getDb().insert(lockins).values({
    id,
    userId,
    kind,
    title: title.slice(0, 160),
    body: text ?? null,
    joinUrl,
    fireAt,
    startsAt: kind === 'meeting' ? fireAt : null,
    status: 'scheduled',
    source: 'manual',
  })
  await getDb().insert(auditLog).values({
    id: crypto.randomUUID(),
    userId,
    action: 'lockin.api_created',
    detail: JSON.stringify({ id, kind, fireAt: fireAt.toISOString() }),
  })

  return {
    id,
    kind,
    title,
    fireAt: fireAt.toISOString(),
    human: formatDateTime(fireAt, settings.timezone, now),
  }
}

async function handle(token: string | null, payload: z.infer<typeof bodySchema>) {
  const user = await currentUser(token)
  if (!user) return json({ ok: false, error: 'Invalid or missing token.' }, 401)
  try {
    const created = await createFromInput(user.id, payload)
    return json({ ok: true, lockin: created })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create the lock in.'
    return json({ ok: false, error: message }, 400)
  }
}

export const Route = createFileRoute('/api/lockin')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const parsed = bodySchema.safeParse({
          kind: url.searchParams.get('kind') ?? undefined,
          title: url.searchParams.get('title') ?? undefined,
          text: url.searchParams.get('text') ?? undefined,
          url: url.searchParams.get('url') ?? undefined,
          at: url.searchParams.get('at') ?? undefined,
          when: url.searchParams.get('when') ?? undefined,
          in: url.searchParams.get('in') ?? undefined,
          minutes: url.searchParams.get('minutes')
            ? Number(url.searchParams.get('minutes'))
            : undefined,
        })
        if (!parsed.success) return json({ ok: false, error: 'Invalid query parameters.' }, 400)
        return handle(bearer(request, url), parsed.data)
      },
      POST: async ({ request }) => {
        let raw: unknown
        try {
          raw = await request.json()
        } catch {
          return json({ ok: false, error: 'Send a JSON body.' }, 400)
        }
        const url = new URL(request.url)
        const parsed = bodySchema.safeParse(raw)
        if (!parsed.success) return json({ ok: false, error: 'Invalid JSON body.' }, 400)
        const token = parsed.data.token ?? bearer(request, url)
        return handle(token, parsed.data)
      },
    },
  },
})
