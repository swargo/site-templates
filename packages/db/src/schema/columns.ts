import { timestamp, uuid } from 'drizzle-orm/pg-core';

/*
 * Columns most tables share. Not exported from the schema index: they're builders, not tables.
 */

/** A random UUID primary key. */
export const id = () => uuid('id').primaryKey().defaultRandom();
export const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull();
/** Set on insert, and to the current time by Drizzle on every update. */
export const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();
