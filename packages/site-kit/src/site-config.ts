import type { BrandName, FooterColumn, NavLink } from '@swargo/design-system';
import { getClient } from './client';

export interface SiteConfig {
  /** Shown in the header logo slot, the footer and page titles. From client.config.ts. */
  name: string;
  /** From client.config.ts. */
  description: string;
  /** From client.config.ts: a brand registered in @swargo/design-system. */
  brand: BrandName;
  /** This app's navigation. */
  nav: NavLink[];
  footer?: {
    tagline?: string;
    columns?: FooterColumn[];
  };
}

/**
 * An app's site config: its own navigation and footer, plus the client's name, description
 * and brand from client.config.ts. Pass name/description/brand only to override them.
 */
export function defineSite(config: Omit<SiteConfig, 'name' | 'description' | 'brand'> & Partial<SiteConfig>): SiteConfig {
  const client = getClient();
  return { name: client.name, description: client.description, brand: client.brand, ...config };
}
