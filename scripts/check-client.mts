/**
 * Checks a client's configuration before (or after) deploying:
 *   npm run check                         (uses the repo-root .env.local / .env)
 *   npm run check -- --production         (also requires the production-only settings)
 * Prints what's set, what's missing and how to fix it. Exits 1 if anything required is wrong.
 */
import { loadRootEnv, repoRoot } from '@site-templates/db/load-env';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import client from '../client.config';
import { FEATURES } from '../packages/site-kit/src/features';
import { databaseUrl, LOCAL_DATABASE_URL } from '../packages/db/src/env';

loadRootEnv();
const production = process.argv.includes('--production') || Boolean(process.env.VERCEL);
let failed = false;
const ok = (msg: string) => console.log(`  ✓ ${msg}`);
const warn = (msg: string) => console.log(`  ! ${msg}`);
const fail = (msg: string) => {
  failed = true;
  console.log(`  ✗ ${msg}`);
};
const env = (name: string) => process.env[name]?.trim() || '';

console.log(`\nChecking ${production ? 'production' : 'local'} configuration\n`);

console.log(`Client (client.config.ts)`);
ok(`Name: ${client.name}`);
if (client.name === 'Site templates') (production ? fail : warn)('The name is still the template’s: set it in client.config.ts.');

// Brand names come from the installed design system's dist/brands folder (its import
// would pull in CSS, which Node can't load).
const brandDir = join(repoRoot(), 'node_modules/@swargo/design-system/dist/brands');
const brands = readdirSync(brandDir)
  .filter((f) => f.endsWith('.js') && !f.startsWith('_') && f !== 'index.js')
  .map((f) => f.replace(/\.js$/, ''));
if (brands.includes(client.brand)) ok(`Brand: ${client.brand}`);
else fail(`Brand "${client.brand}" is not in the installed design system (has: ${brands.join(', ')}). Release the brand, then npm update @swargo/design-system.`);

const missingApps = client.features.filter((f) => !existsSync(join(repoRoot(), 'apps', FEATURES[f].app)));
if (missingApps.length) fail(`client.config.ts lists ${missingApps.join(', ')}, but the app folder is gone.`);
else ok(`Features: ${client.features.join(', ')}`);

console.log('\nDatabase');
const url = databaseUrl();
if (production && (!env('DATABASE_URL') || url === LOCAL_DATABASE_URL)) {
  fail('DATABASE_URL is not set. In Vercel: Storage → Create → Neon, connect it to this project.');
} else {
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    const { rows } = await pool.query<{ n: number }>(
      "select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name in ('user','media')",
    );
    if (rows[0]?.n !== 2) fail('Connected, but the tables are missing: run npm run db:migrate.');
    else {
      ok(`Connected${url === LOCAL_DATABASE_URL ? ' (local development database)' : ''}, tables are in place.`);
      const { rows: users } = await pool.query<{ n: number }>('select count(*)::int as n from "user"');
      if (users[0]?.n) ok(`${users[0].n} admin user(s).`);
      else fail('No admin users yet: run npm run create-admin.');
    }
  } catch (error) {
    fail(`Could not connect: ${error instanceof Error ? error.message : error}.${url === LOCAL_DATABASE_URL ? ' Start it with npm run db:dev (or npm run dev).' : ''}`);
  } finally {
    await pool.end();
  }
}

console.log('\nAdmin sign-in');
const secret = env('BETTER_AUTH_SECRET');
if (secret.length >= 32) ok('BETTER_AUTH_SECRET is set.');
else if (production) fail('BETTER_AUTH_SECRET is missing or short: generate one with  openssl rand -base64 32');
else warn('BETTER_AUTH_SECRET is not set (a development-only secret is used locally).');
if (env('BETTER_AUTH_URL')) ok(`BETTER_AUTH_URL: ${env('BETTER_AUTH_URL')}`);
else (production ? fail : warn)('BETTER_AUTH_URL is not set: the site’s public URL, e.g. https://www.client.com');

console.log('\nImages');
if (env('BLOB_READ_WRITE_TOKEN')) ok('Vercel Blob is connected.');
else (production ? fail : warn)('BLOB_READ_WRITE_TOKEN is not set: uploads are saved to .data/uploads (local only). In Vercel: Storage → Create → Blob.');

console.log('\nInstall');
if (env('GITHUB_TOKEN')) ok('GITHUB_TOKEN is set (for installing @swargo/design-system).');
else (production ? fail : warn)('GITHUB_TOKEN is not set: npm install of the design system will fail. Use a classic token with read:packages.');

console.log(failed ? '\nSome required settings need attention (✗).\n' : '\nAll required settings look good.\n');
process.exit(failed ? 1 : 0);
