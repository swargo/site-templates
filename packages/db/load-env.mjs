// Plain JS (no build step) so next.config files and scripts can both import it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
 * Loads the repo-root .env.local and .env, so every app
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

/**
 * The repo's own packages an app uses, directly or through another package. They're
 * published as TypeScript source, so next.config lists them in transpilePackages. Read
 * from package.json files, so adding or removing a dependency is the only edit needed.
 */
export function workspacePackages(appDir = process.cwd()) {
  const root = repoRoot(appDir);
  const readJson = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  /** Package name → folder, for everything in packages/. */
  const folders = new Map(
    readdirSync(join(root, 'packages'))
      .map((name) => join(root, 'packages', name))
      .filter((dir) => existsSync(join(dir, 'package.json')))
      .map((dir) => [readJson(dir).name, dir]),
  );
  const found = new Set();
  const visit = (dir) => {
    for (const name of Object.keys(readJson(dir).dependencies ?? {})) {
      if (!folders.has(name) || found.has(name)) continue;
      found.add(name);
      visit(folders.get(name));
    }
  };
  visit(appDir);
  return [...found];
}
