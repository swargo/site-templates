import type { BrandName, FooterColumn, NavLink } from '@swargo/design-system';

/** Everything that changes from one client to the next, kept in each app's site.config.ts. */
export interface SiteConfig {
  /** Shown in the header logo slot, the footer and page titles. */
  name: string;
  description: string;
  /** A brand registered in @swargo/design-system (type-checked). */
  brand: BrandName;
  /** Main navigation. */
  nav: NavLink[];
  footer?: {
    tagline?: string;
    columns?: FooterColumn[];
  };
}

export function defineSite(config: SiteConfig): SiteConfig {
  return config;
}
