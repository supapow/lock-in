import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

/**
 * `users.id` is the Clerk user id. Identity is mirrored here on first request
 * so every domain row can be scoped with a plain foreign key.
 */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email'),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * A lock in is a scheduled full-screen takeover. `kind` decides what the
 * takeover shows: a calendar meeting, a finished timer, a message, or a
 * reminder.
 *
 * `fire_at` is the moment the overlay should appear (for meetings this is the
 * event start minus the user's lead time). `starts_at` is the real event start,
 * used for the "starts in" countdown.
 */
export const lockins = pgTable(
  'lockins',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull().default('reminder'),
    title: text('title').notNull(),
    body: text('body'),
    joinUrl: text('join_url'),
    fireAt: timestamp('fire_at', { withTimezone: true }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    status: text('status').notNull().default('scheduled'),
    source: text('source').notNull().default('manual'),
    sourceEventUid: text('source_event_uid'),
    calendarFeedId: text('calendar_feed_id'),
    firedAt: timestamp('fired_at', { withTimezone: true }),
    dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
    snoozedUntil: timestamp('snoozed_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('lockins_user_fire_idx').on(table.userId, table.fireAt),
    index('lockins_user_status_fire_idx').on(table.userId, table.status, table.fireAt),
    uniqueIndex('lockins_user_source_event_idx').on(table.userId, table.sourceEventUid),
  ],
)

export const calendarFeeds = pgTable(
  'calendar_feeds',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    icsUrl: text('ics_url').notNull(),
    color: text('color').notNull().default('#d8ff3e'),
    enabled: boolean('enabled').notNull().default(true),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('calendar_feeds_user_idx').on(table.userId, table.createdAt)],
)

export const userSettings = pgTable('user_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  timezone: text('timezone').notNull().default('UTC'),
  leadMinutes: integer('lead_minutes').notNull().default(1),
  sound: boolean('sound').notNull().default(true),
  pausedUntil: timestamp('paused_until', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * Personal tokens for Siri / Shortcuts and `/api/lockin`. Only the SHA-256 hash
 * is stored; the raw token is shown once when it is created.
 */
export const apiTokens = pgTable(
  'api_tokens',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    label: text('label').notNull().default('Siri'),
    prefix: text('prefix').notNull(),
    tokenHash: text('token_hash').notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('api_tokens_hash_idx').on(table.tokenHash),
    index('api_tokens_user_idx').on(table.userId, table.createdAt),
  ],
)

export const auditLog = pgTable(
  'audit_log',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    detail: text('detail'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('audit_user_created_idx').on(table.userId, table.createdAt)],
)
