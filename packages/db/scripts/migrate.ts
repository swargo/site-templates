/**
 * Applies any new migrations in ../migrations. Safe to run repeatedly.
 *   npm run db:migrate            (local dev database, or DATABASE_URL if set)
 * The admin app runs this before every Vercel build, so each deploy's database is current.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { loadRootEnv } from '../load-env.mjs';
import { databaseUrl } from '../src/env';

loadRootEnv();

if (process.env.VERCEL && !process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set: connect a Neon database to this Vercel project.');
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl() });
try {
  await migrate(drizzle(pool), { migrationsFolder: join(dirname(fileURLToPath(import.meta.url)), '../migrations') });
  console.log('Database is up to date.');
} catch (error) {
  console.error('Migration failed:', error instanceof Error ? error.message : error);
  console.error('Locally, is the dev database running? Start it with `npm run dev` (or `npm run db:dev`).');
  process.exitCode = 1;
} finally {
  await pool.end();
}
