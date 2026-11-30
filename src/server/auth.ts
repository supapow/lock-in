import { eq } from 'drizzle-orm'
import { auth, clerkClient } from '@clerk/tanstack-react-start/server'
import { getDb } from './db.ts'
import { users } from '../db/schema.ts'

export interface Viewer {
  id: string
  email: string | null
  name: string | null
  avatarUrl: string | null
  status: string
}

/**
 * Resolves the Clerk session and mirrors the identity into Postgres on first
 * use. Call this only from server functions / loaders.
 */
export async function getViewer(): Promise<Viewer | null> {
  if (!process.env.CLERK_SECRET_KEY) return null
  const { userId } = await auth()
  if (!userId) return null

  const db = getDb()
  const existing = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  if (existing[0]) {
    await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, userId))
    return {
      id: existing[0].id,
      email: existing[0].email,
      name: existing[0].name,
      avatarUrl: existing[0].avatarUrl,
      status: existing[0].status,
    }
  }

  let email: string | null = null
  let name: string | null = null
  let avatarUrl: string | null = null
  try {
    const user = await clerkClient().users.getUser(userId)
    email = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? null
    name = user.fullName ?? user.username ?? null
    avatarUrl = user.imageUrl ?? null
  } catch {
    // The row is still usable without a profile fetch.
  }

  await db
    .insert(users)
    .values({ id: userId, email, name, avatarUrl, status: 'active' })
    .onConflictDoUpdate({
      target: users.id,
      set: { email, name, avatarUrl, lastSeenAt: new Date() },
    })

  return { id: userId, email, name, avatarUrl, status: 'active' }
}

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer()
  if (!viewer) throw new Error('UNAUTHENTICATED')
  return viewer
}

export async function requireActiveViewer(): Promise<Viewer> {
  const viewer = await requireViewer()
  if (viewer.status !== 'active') throw new Error('ACCOUNT_INACTIVE')
  return viewer
}
