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
export { and, asc, count, desc, eq, exists, ilike, inArray, isNotNull, ne, or, sql, type SQL } from 'drizzle-orm';

/** A search term for ilike: matches it anywhere, with %, _ and \ in it taken literally. */
export const containsPattern = (term: string) => `%${term.replace(/[\\%_]/g, '\\$&')}%`;
