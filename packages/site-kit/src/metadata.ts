import type { Metadata } from 'next';
import type { SiteConfig } from './site-config';

/** Root metadata: "<page> | <site>" titles and the site description. */
export function siteMetadata(site: SiteConfig): Metadata {
  return {
    title: { default: site.name, template: `%s | ${site.name}` },
    description: site.description,
  };
}
