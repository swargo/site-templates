import { brandNames } from '@swargo/design-system';
import type { ClientConfig } from './client-config';
import { clientConfig as client } from './config';

// The type check catches typos; this catches a brand missing from the installed package,
// once, when the first page loads.
if (!(brandNames as string[]).includes(client.brand)) {
  throw new Error(
    `client.config.ts brand "${client.brand}" is not in the installed @swargo/design-system (has: ${brandNames.join(', ')}). ` +
      'Release the brand from the design system, then npm update @swargo/design-system.',
  );
}

/** The client this site is for, from client.config.ts at the repo root. */
export function getClient(): ClientConfig {
  return client;
}
