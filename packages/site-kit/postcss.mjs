import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Finds the design system's breakpoints.css by walking up from the app's folder, so it
 * works wherever npm hoists the package in this monorepo. (Turbopack evaluates PostCSS
 * configs in a virtual module system, so require.resolve can't be used here.)
 */
function findBreakpoints(from = process.cwd()) {
  for (let dir = from; ; dir = dirname(dir)) {
    const file = join(dir, 'node_modules/@swargo/design-system/dist/breakpoints.css');
    if (existsSync(file)) return file;
    if (dirname(dir) === dir) throw new Error('@swargo/design-system is not installed: run npm install.');
  }
}

/**
 * PostCSS config that makes the design system's breakpoints available in an app's
 * CSS Modules: `@media (--smui)` (< 768px) and `@media (--lgui)` (>= 768px).
 */
export default {
  plugins: {
    '@csstools/postcss-global-data': { files: [findBreakpoints()] },
    'postcss-custom-media': {},
  },
};
