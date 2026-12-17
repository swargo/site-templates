/**
 * Runs a real Postgres for local development, with no Docker or Homebrew needed:
 * the binaries come from npm (embedded-postgres). Data lives in <repo>/.data/postgres and
 * survives restarts. `npm run dev` starts this alongside the apps.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadRootEnv, repoRoot } from '../load-env.mjs';
import { LOCAL_DATABASE, LOCAL_DATABASE_URL } from '../src/env';

loadRootEnv();
if (process.env.DATABASE_URL && process.env.DATABASE_URL !== LOCAL_DATABASE_URL) {
  console.log('DATABASE_URL points at another database, so the local one is not started.');
  // Stay alive so `turbo dev` doesn't treat this as a failure.
  setInterval(() => {}, 1 << 30);
} else {
  const dataDir = join(repoRoot(), '.data/postgres');
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    port: LOCAL_DATABASE.port,
    user: LOCAL_DATABASE.user,
    password: LOCAL_DATABASE.password,
    persistent: true,
    onLog: () => {},
  });

  if (!existsSync(join(dataDir, 'PG_VERSION'))) {
    console.log('Creating the local database (first run only)…');
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase(LOCAL_DATABASE.database);
  } catch {
    // Already exists.
  }
  console.log(`Local Postgres running: ${LOCAL_DATABASE_URL}`);

  execFileSync('npx', ['tsx', join(import.meta.dirname, 'migrate.ts')], { stdio: 'inherit' });

  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
