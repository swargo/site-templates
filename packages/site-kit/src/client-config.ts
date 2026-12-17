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
}
