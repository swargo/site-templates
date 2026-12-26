import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { databaseUrl } from './env';
import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;

// One pool per server process, kept across dev reloads.
const cache = globalThis as unknown as { __db?: Database };

function createDb(): Database {
  const pool = new Pool({
    connectionString: databaseUrl(),
    // Serverless functions run many copies: keep each one's pool small.
    max: process.env.VERCEL ? 3 : 10,
  });
  return drizzle(pool, { schema });
}

/** The database. Created on first use, so importing this never needs a connection. */
export function getDb(): Database {
  return (cache.__db ??= createDb());
}

export { schema };
export type { PgColumn } from 'drizzle-orm/pg-core';
export { and, asc, count, desc, eq, exists, gt, gte, ilike, inArray, isNotNull, isNull, lt, lte, ne, or, sql, type SQL } from 'drizzle-orm';

/** A search term for ilike: matches it anywhere, with %, _ and \ in it taken literally. */
export const containsPattern = (term: string) => `%${term.replace(/[\\%_]/g, '\\$&')}%`;

/** Rows to skip for a list page (pages count from 1; anything lower is page 1). */
export const pageOffset = (page: number, size: number) => (Math.max(1, page) - 1) * size;
/** How many pages a list of `total` rows makes: at least 1, so an empty list has a page. */
export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / size));

/** The Postgres error behind a failed query (drizzle wraps it in `cause`). */
const pgError = (error: unknown) =>
  ((error as { cause?: unknown })?.cause ?? error) as { code?: string; constraint?: string } | undefined;

/** The unique constraint a write broke (like "posts_slug_unique"), or undefined for other errors. */
export function uniqueViolation(error: unknown) {
  const e = pgError(error);
  return e?.code === '23505' ? (e.constraint ?? '') : undefined;
}

/** True when a delete failed because something still points at the row (a restrict foreign key). */
export const isStillReferenced = (error: unknown) => pgError(error)?.code === '23503';

/** True when a write broke an exclusion constraint (like two overlapping bookings). */
export const isExclusionViolation = (error: unknown) => pgError(error)?.code === '23P01';

/** Admin logins, A–Z by name: for "link this person to a login" dropdowns. */
export function listUsers() {
  return getDb().select({ id: schema.user.id, name: schema.user.name, email: schema.user.email }).from(schema.user).orderBy(schema.user.name);
}
