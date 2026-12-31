/**
 * Creates a client's site: a copy of this template in its own folder, with only the
 * features the client has and their details in client.config.ts. The copy has no link back
 * to this repo. Usually run by the /new-client skill; by hand:
 *
 *   npm run create-client -- --dir ~/Documents/Repos/acme-ceramics --name "Acme Ceramics" \
 *     --description "Handmade stoneware from Denver." --brand acme --features shop,blog
 *
 * It only copies and edits files: it doesn't install, commit or create anything online.
 * Everything else that depends on the feature list (landing's links and local proxy, the
 * admin's sections) reads client.config.ts, so only these need editing here:
 *   - the dropped apps and admin sections are deleted, with their packages (packages/shop, packages/blog-cms),
 *     and their vercel.json routes removed;
 *   - text marked `feature:<name>` in README.md, .env.example and CLAUDE.md is removed for
 *     dropped features, and text marked `template-only` always.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ALL_FEATURES, FEATURES, type Feature } from '../packages/site-kit/src/features';
import { isCurrency } from '../packages/shared/src/money';
import { isTimeZone } from '../packages/shared/src/time';

const TEMPLATE = resolve(import.meta.dirname, '..');

/** Template-only files: tools for making clients, not part of a client's site. */
const TEMPLATE_ONLY = ['.claude/skills/new-client/', 'scripts/create-client.mts', 'docs/new-client.md', 'docs/plans/', 'TODO.md'];

const { values } = parseArgs({
  options: {
    dir: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string', default: '' },
    brand: { type: 'string', default: 'basis' },
    currency: { type: 'string', default: 'USD' },
    'time-zone': { type: 'string', default: 'America/Denver' },
    features: { type: 'string' },
  },
});

function fail(message: string): never {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

if (!values.dir || !values.name || !values.features) {
  fail('Usage: npm run create-client -- --dir <folder> --name "<name>" --features shop,blog,scheduling [--description "<text>"] [--brand <brand>] [--currency USD] [--time-zone America/Denver]');
}
const dir = resolve(values.dir.replace(/^~(?=$|\/)/, homedir()));
if (existsSync(dir) && readdirSync(dir).length) fail(`${dir} already exists and isn't empty.`);
if (dir.startsWith(TEMPLATE + '/')) fail('Put the client folder outside the template repo.');

const requested = values.features.split(',').map((f) => f.trim()).filter(Boolean);
const unknown = requested.filter((f) => !(f in FEATURES));
if (unknown.length) fail(`Unknown features: ${unknown.join(', ')}. Use any of: ${ALL_FEATURES.join(', ')}.`);
if (!requested.length) fail('Pick at least one feature.');
const keep = ALL_FEATURES.filter((f) => requested.includes(f));
const drop = ALL_FEATURES.filter((f) => !requested.includes(f));

const brand = values.brand;
const currency = values.currency.toUpperCase();
if (!isCurrency(currency)) fail(`Currency "${values.currency}" isn't an ISO 4217 code like USD.`);
const timeZone = values['time-zone'];
if (!isTimeZone(timeZone)) fail(`Time zone "${timeZone}" isn't an IANA zone like America/Denver (not an abbreviation like MST).`);
if (!/^[a-z][a-z0-9-]*$/.test(brand)) fail(`Brand "${brand}" should be a lowercase key like "acme".`);
// Brand names come from the installed design system's dist (its JS entry imports CSS).
const brands = readdirSync(join(TEMPLATE, 'node_modules/@swargo/design-system/dist/brands'))
  .filter((f) => f.endsWith('.js') && !f.startsWith('_') && f !== 'index.js')
  .map((f) => f.replace(/\.js$/, ''));

// ── Copy every file git tracks or would track (no node_modules, .env.local, .data…) ────
const droppedApps = drop.map((f) => `apps/${FEATURES[f].app}/`);
/** Packages only one feature uses, removed with it. (Their database tables stay: unused and empty.) */
const FEATURE_PACKAGES: Partial<Record<Feature, string>> = { shop: 'shop', blog: 'blog-cms', scheduling: 'booking' };
const droppedPackageNames = drop.flatMap((f) => FEATURE_PACKAGES[f] ?? []);
const droppedPackages = droppedPackageNames.map((name) => `packages/${name}/`);
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: TEMPLATE })
  .toString()
  .split('\0')
  .filter((f) => f && existsSync(join(TEMPLATE, f)))
  .filter((f) => ![...TEMPLATE_ONLY, ...droppedApps, ...droppedPackages].some((prefix) => f === prefix || f.startsWith(prefix)));
for (const file of files) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  cpSync(join(TEMPLATE, file), join(dir, file));
}

const read = (file: string) => readFileSync(join(dir, file), 'utf8');
const write = (file: string, text: string) => writeFileSync(join(dir, file), text);

/**
 * Removes marked text for each tag in `remove`, and the markers of every other tag.
 * Markers: a `<!-- tag -->` / `# tag` line opening a block closed by `<!-- /tag -->` /
 * `# /tag`, or `<!-- tag -->` at the end of a single line (e.g. a table row).
 */
function stripMarked(text: string, remove: string[]) {
  for (const tag of remove) {
    text = text
      .replace(new RegExp(`^(<!-- ${tag} -->|# ${tag})\\n[\\s\\S]*?^(<!-- /${tag} -->|# /${tag})\\n\\n?`, 'gm'), '')
      .replace(new RegExp(`^.* <!-- ${tag} -->\\n`, 'gm'), '');
  }
  return text
    .replace(/^(<!-- \/?(feature:\w+|template-only) -->|# \/?feature:\w+)\n/gm, '')
    .replace(/ <!-- feature:\w+ -->$/gm, '');
}
const removeTags = ['template-only', ...drop.map((f) => `feature:${f}`)];

// ── Remove what the client doesn't have ──────────────────────────────────────────────
for (const feature of drop) {
  rmSync(join(dir, 'apps/admin/src/app/(dashboard)', feature), { recursive: true, force: true });
}
const vercel = JSON.parse(read('vercel.json'));
for (const [service, { root }] of Object.entries<{ root: string }>(vercel.services)) {
  if (!droppedApps.includes(`${root}/`)) continue;
  delete vercel.services[service];
  vercel.rewrites = vercel.rewrites.filter((r: { destination?: { service?: string } }) => r.destination?.service !== service);
}
write('vercel.json', JSON.stringify(vercel, null, 2) + '\n');
if (droppedPackageNames.length) {
  // Each app's next.config compiles the @site-templates packages found through package.json.
  const admin = JSON.parse(read('apps/admin/package.json'));
  for (const name of droppedPackageNames) delete admin.dependencies[`@site-templates/${name}`];
  write('apps/admin/package.json', JSON.stringify(admin, null, 2) + '\n');
}
write('.env.example', stripMarked(read('.env.example'), removeTags));
write('CLAUDE.md', stripMarked(read('CLAUDE.md'), removeTags));

// ── The client's details ─────────────────────────────────────────────────────────────
const json = JSON.stringify;
write(
  'client.config.ts',
  `import type { ClientConfig } from '@site-templates/site-kit/client-config';

/**
 * Who this site is for. Every app reads it: the name goes in headers, footers and page
 * titles, the brand picks the design-system theme, the features list decides which
 * sections the home page and admin show, and prices and dates use the currency and time zone.
 */
const client: ClientConfig = {
  name: ${json(values.name)},
  description: ${json(values.description)},
  // A brand registered in @swargo/design-system; a typo here fails the type check.
  brand: ${json(brand)},
  features: [${keep.map((f) => json(f)).join(', ')}],
  currency: ${json(currency)},
  timeZone: ${json(timeZone)},
};

export default client;
`,
);

const pkg = JSON.parse(read('package.json'));
pkg.name = basename(dir).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
pkg.description = `${values.name} website`;
delete pkg.scripts['create-client'];
for (const feature of drop) delete pkg.scripts[`dev:${FEATURES[feature].app}`];
write('package.json', JSON.stringify(pkg, null, 2) + '\n');

const created = new Date().toISOString().slice(0, 10);
const intro =
  `# ${values.name}\n\n${values.description ? values.description + '\n\n' : ''}` +
  `The ${values.name} website: ${keep.map((f) => FEATURES[f].label.toLowerCase()).join(', ')}, ` +
  `and an admin at \`/admin\`. Built on [\`@swargo/design-system\`](https://github.com/swargo/sw-design-system) ` +
  `with the \`${brand}\` brand. Created from site-templates on ${created}.\n`;
write('README.md', stripMarked(read('README.md').replace(/<!-- intro -->[\s\S]*?<!-- \/intro -->\n/, intro), removeTags));

console.log(`\n✓ Created ${values.name} in ${dir}`);
console.log(`  Features: ${keep.join(', ')}${drop.length ? ` (removed ${drop.join(', ')})` : ''}`);
console.log(`  Brand: ${brand}${brands.includes(brand) ? '' : '  ! not in the installed design system yet: release it, then npm update @swargo/design-system there'}`);
console.log(`\nNext:\n  cd ${dir}\n  npm install\n  npm run dev\n`);
