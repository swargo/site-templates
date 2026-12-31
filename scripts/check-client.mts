/**
 * Checks a client's local configuration: npm run check (uses the repo-root .env.local / .env).
 * Prints what's set, what's missing and how to fix it. Exits 1 if anything required is wrong.
 * Live settings are checked by deploying: the build fails with a clear message if one is missing.
 */
import { loadRootEnv, repoRoot } from '@site-templates/db/load-env';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import client from '../client.config';
import { FEATURES } from '../packages/site-kit/src/features';
import { isCurrency } from '../packages/shared/src/money';
import { isTimeZone } from '../packages/shared/src/time';
import { databaseUrl, LOCAL_DATABASE_URL } from '../packages/db/src/env';

loadRootEnv();
let failed = false;
const ok = (msg: string) => console.log(`  ✓ ${msg}`);
const warn = (msg: string) => console.log(`  ! ${msg}`);
const fail = (msg: string) => {
  failed = true;
  console.log(`  ✗ ${msg}`);
};
const env = (name: string) => process.env[name]?.trim() || '';

console.log('\nChecking the local configuration\n');

console.log(`Client (client.config.ts)`);
ok(`Name: ${client.name}`);
if (client.name === 'Site templates') warn('The name is still the template’s: set it in client.config.ts.');

// Brand names come from the installed design system's dist/brands folder (its import
// would pull in CSS, which Node can't load).
const brandDir = join(repoRoot(), 'node_modules/@swargo/design-system/dist/brands');
const brands = readdirSync(brandDir)
  .filter((f) => f.endsWith('.js') && !f.startsWith('_') && f !== 'index.js')
  .map((f) => f.replace(/\.js$/, ''));
if (brands.includes(client.brand)) ok(`Brand: ${client.brand}`);
else fail(`Brand "${client.brand}" is not in the installed design system (has: ${brands.join(', ')}). Release the brand, then npm update @swargo/design-system.`);

if (isCurrency(client.currency)) ok(`Currency: ${client.currency}`);
else fail(`Currency "${client.currency}" isn't an ISO 4217 code like USD.`);
if (isTimeZone(client.timeZone)) ok(`Time zone: ${client.timeZone}`);
else fail(`Time zone "${client.timeZone}" isn't an IANA zone like America/Denver (not an abbreviation like MST).`);

const missingApps = client.features.filter((f) => !existsSync(join(repoRoot(), 'apps', FEATURES[f].app)));
if (missingApps.length) fail(`client.config.ts lists ${missingApps.join(', ')}, but the app folder is gone.`);
else ok(`Features: ${client.features.join(', ')}`);

console.log('\nDatabase');
const url = databaseUrl();
const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
let shippingRates: number | undefined;
/** Services someone active offers: what the booking page shows. */
let bookable: number | undefined;
try {
  const { rows } = await pool.query<{ n: number }>(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name in ('user','media')",
  );
  if (rows[0]?.n !== 2) fail('Connected, but the tables are missing: run npm run db:migrate.');
  else {
    ok(`Connected${url === LOCAL_DATABASE_URL ? ' (local development database)' : ''}, tables are in place.`);
    const { rows: users } = await pool.query<{ n: number }>(`select count(*)::int as n from "user" where role = 'admin'`);
    if (users[0]?.n) ok(`${users[0].n} admin user(s).`);
    else fail('No admin users yet: run npm run create-admin.');
    if (client.features.includes('shop')) {
      const { rows: rates } = await pool.query<{ n: number }>('select count(*)::int as n from shop.shipping_rates where active');
      shippingRates = rates[0]?.n ?? 0;
    }
    if (client.features.includes('scheduling')) {
      const { rows: offered } = await pool.query<{ n: number }>(
        `select count(distinct s.id)::int as n from booking.services s
         join booking.staff_services ss on ss.service_id = s.id
         join booking.staff p on p.id = ss.staff_id and p.active
         where s.active`,
      );
      bookable = offered[0]?.n ?? 0;
      const { rows: saved } = await pool.query<{ time_zone: string }>('select time_zone from booking.settings where id = 1');
      const savedZone = saved[0]?.time_zone;
      if (savedZone && savedZone !== client.timeZone) {
        warn(
          `Booking's saved time zone (${savedZone}) differs from client.config.ts (${client.timeZone}). Booking now uses the config's: ` +
            'set timeZone to the business’s zone, or staff hours and closures will be read in the wrong zone.',
        );
      }
    }
  }
} catch (error) {
  fail(`Could not connect: ${error instanceof Error ? error.message : error}.${url === LOCAL_DATABASE_URL ? ' Start it with npm run db:dev (or npm run dev).' : ''}`);
} finally {
  await pool.end();
}

console.log('\nAdmin sign-in');
const secret = env('BETTER_AUTH_SECRET');
if (secret.length >= 32) ok('BETTER_AUTH_SECRET is set.');
else warn('BETTER_AUTH_SECRET is not set (a development-only secret is used locally).');
if (env('BETTER_AUTH_URL')) ok(`BETTER_AUTH_URL: ${env('BETTER_AUTH_URL')}`);
else ok('BETTER_AUTH_URL is not set (http://localhost:3000 is used locally).');

console.log('\nImages');
if (env('BLOB_STORE_ID')) ok('Vercel Blob is connected.');
else warn('BLOB_STORE_ID is not set: uploads are saved to .data/uploads (local only). In Vercel: Storage → Create → Blob.');

if (client.features.includes('shop')) {
  console.log('\nShop payments (Stripe)');
  const key = env('STRIPE_SECRET_KEY');
  if (!key) warn('STRIPE_SECRET_KEY is not set: checkout is a demo (no payment). Add a test key (sk_test_…) to try real checkout.');
  else if (key.startsWith('sk_live_') || key.startsWith('rk_live_')) warn('STRIPE_SECRET_KEY is a live key: use a test key (sk_test_…) locally.');
  else ok('STRIPE_SECRET_KEY is a test key.');
  if (env('STRIPE_WEBHOOK_SECRET')) ok('STRIPE_WEBHOOK_SECRET is set.');
  else if (key) warn('STRIPE_WEBHOOK_SECRET is not set: paid orders won’t be recorded. Run stripe listen (see the README).');
  if (shippingRates === 0) warn('No active shipping rates: add one in the admin under Shop → Settings.');
  else if (shippingRates) ok(`${shippingRates} active shipping rate(s).`);
}

if (client.features.includes('scheduling')) {
  console.log('\nBookings');
  if (bookable === 0) warn('Nothing can be booked yet: in the admin, add a service under Booking › Services and someone who offers it (with hours) under Staff.');
  else if (bookable) ok(`${bookable} bookable service(s).`);
  const resend = env('RESEND_API_KEY');
  const from = env('EMAIL_FROM');
  if (resend && from) ok(`Emails are sent from ${from}.`);
  else if (resend || from) warn(`${resend ? 'EMAIL_FROM' : 'RESEND_API_KEY'} is not set: emails are printed in the terminal instead of sent. Set both (see .env.example).`);
  else ok('RESEND_API_KEY is not set: booking emails are printed in the terminal (fine locally).');
}

console.log('\nInstall');
if (env('GITHUB_TOKEN')) ok('GITHUB_TOKEN is set (for installing @swargo/design-system).');
else warn('GITHUB_TOKEN is not set: npm install of the design system will fail. Use a classic token with read:packages.');

console.log(failed ? '\nSome required settings need attention (✗).\n' : '\nAll required settings look good.\n');
process.exit(failed ? 1 : 0);
