import { Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import * as schema from '../db/schema.ts'

let pool: Pool | null = null

export function databaseUrl(): string | null {
  return process.env.DATABASE_URL ?? null
}

export function directDatabaseUrl(): string | null {
  return process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? null
}

export function getPool(): Pool {
  const url = databaseUrl()
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Run `neon link` or add a pooled Neon connection string.',
    )
  }
  if (!pool) {
    pool = new Pool({ connectionString: url })
  }
  return pool
}

export function getDb() {
  return drizzle(getPool(), { schema })
}

export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end()
    pool = null
  }
}
