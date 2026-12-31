import type { ClientConfig } from '@site-templates/site-kit/client-config';

/**
 * Who this site is for. Every app reads it: the name goes in headers, footers and page
 * titles, the brand picks the design-system theme, the features list decides which
 * sections the home page and admin show, and prices and dates use the currency and time zone.
 *
 * In the template this lists every feature. `npm run create-client` (the /new-client
 * skill) writes this file for each client and deletes the apps they don't use.
 */
const client: ClientConfig = {
  name: 'Site templates',
  description: 'Starter sites built on the SW design system.',
  // A brand registered in @swargo/design-system; a typo here fails the type check.
  brand: 'basis',
  features: ['shop', 'blog', 'scheduling'],
  currency: 'USD',
  timeZone: 'America/Denver',
};

export default client;
