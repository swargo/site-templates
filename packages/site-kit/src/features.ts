/**
 * The parts of a site a client can have, and where each lives. The single source for
 * feature metadata: apps, scripts and next.config files read it (it has no design-system
 * import, so plain Node can load it). Which ones a site has is set in client.config.ts.
 */
export const FEATURES = {
  shop: { label: 'Shop', path: '/shop', app: 'ecommerce', devPort: 3002 },
  blog: { label: 'Blog', path: '/blog', app: 'blog', devPort: 3003 },
  scheduling: { label: 'Booking', path: '/scheduler', app: 'scheduler', devPort: 3001 },
} as const;

export type Feature = keyof typeof FEATURES;

export const ALL_FEATURES = Object.keys(FEATURES) as Feature[];

/** The admin is not a feature: every site has it. */
export const ADMIN = { path: '/admin', devPort: 3004 } as const;
