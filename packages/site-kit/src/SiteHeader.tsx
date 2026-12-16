import { Header } from '@swargo/design-system';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SiteConfig } from './site-config';

/** The design system Header, wired to Next.js links and the site's navigation. */
export function SiteHeader({ site, actions }: { site: SiteConfig; actions?: ReactNode }) {
  return <Header logo={site.name} homeHref="/" links={site.nav} actions={actions} linkAs={Link} sticky />;
}
