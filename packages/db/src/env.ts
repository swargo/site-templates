/** The local development database that `npm run dev` starts (see scripts/dev-server.ts). */
export const LOCAL_DATABASE = {
  port: 5433,
  user: 'postgres',
  password: 'postgres',
  database: 'site',
};
export const LOCAL_DATABASE_URL = `postgres://${LOCAL_DATABASE.user}:${LOCAL_DATABASE.password}@localhost:${LOCAL_DATABASE.port}/${LOCAL_DATABASE.database}`;

/** DATABASE_URL, or the local dev database outside production. */
export function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL) {
    throw new Error('DATABASE_URL is not set. Connect a Neon database to this Vercel project (Storage tab).');
  }
  return LOCAL_DATABASE_URL;
}
