/**
 * Creates an admin account. Run it once per client after the database is set up:
 *   npm run create-admin
 * It asks for a name, email and password. To create one on the client's production
 * database, first pull their settings: npx vercel env pull .env.local --environment=production
 * (and delete .env.local afterwards).
 */
import { loadRootEnv } from '@site-templates/db/load-env';
import { createInterface } from 'node:readline/promises';

loadRootEnv();
const { createUserWithPassword } = await import('../src/index');

// Read answers line by line, so it works typed or piped (e.g. from a setup script).
const rl = createInterface({ input: process.stdin, terminal: false });
const lines = rl[Symbol.asyncIterator]();
async function ask(question: string) {
  process.stdout.write(question);
  const { value } = await lines.next();
  return String(value ?? '').trim();
}
const name = await ask('Name: ');
const email = await ask('Email: ');
const password = await ask('Password (12+ characters): ');
rl.close();

try {
  const user = await createUserWithPassword({ name, email, password });
  console.log(`Created ${user.email}. Sign in at /admin/login.`);
  process.exit(0);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
