import type { BrandName } from '@swargo/design-system';
import type { Feature } from './features';

/** The shape of client.config.ts at the repo root. Types only, so anything can import it. */
export interface ClientConfig {
  /** Shown in the header, footer and page titles. */
  name: string;
  /** The default meta description. */
  description: string;
  /** A brand registered in @swargo/design-system. */
  brand: BrandName;
  /** The parts of the site this client has. */
  features: Feature[];
  /** ISO 4217 code for every price on the site. Set it before the first sale: changing it later mixes currencies. */
  currency: string;
  /** IANA time zone the business works in, e.g. America/Denver. Admin dates and pickup times are shown in it. */
  timeZone: string;
}
