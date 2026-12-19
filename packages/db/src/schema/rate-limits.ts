import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Counters for rate limits (sign-in attempts, bookings, checkouts): one row per key, counting
 * hits until `resetAt`. Kept in the database because serverless functions share no memory.
 * Keys hold a hash, never the email or IP address itself.
 */
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
});
