// Plain JS (no build step) so next.config files and scripts can both import it.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';

/** The monorepo root (the folder with turbo.json). */
export function repoRoot(from = process.cwd()) {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'turbo.json'))) return dir;
    if (dirname(dir) === dir) throw new Error('Could not find the repo root (turbo.json).');
  }
}

/**
 * Loads the repo-root .env.local and .env (what `vercel env pull` writes), so every app
 * and script shares one set of variables locally. Variables already set win, so on
 * Vercel the project's settings are used.
 */
export function loadRootEnv() {
  const root = repoRoot();
  for (const file of ['.env.local', '.env']) {
    const path = join(root, file);
    if (!existsSync(path)) continue;
    for (const [key, value] of Object.entries(parseEnv(readFileSync(path, 'utf8')))) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}
