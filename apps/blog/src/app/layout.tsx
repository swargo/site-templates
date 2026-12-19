import { SiteFooter, SiteHeader, SiteRoot, siteMetadata } from '@site-templates/site-kit';
import { PageShell } from '@swargo/design-system';
import { Analytics } from '@vercel/analytics/next';
import type { ReactNode } from 'react';
import { basePath } from '@/base-path';
import { site } from '@/site.config';

export const metadata = siteMetadata(site);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRoot site={site}>
      {/* Lets feed readers find the RSS feed from any page (React moves it into <head>). */}
      <link rel="alternate" type="application/rss+xml" title={site.name} href={`${basePath}/feed.xml`} />
      <PageShell header={<SiteHeader site={site} />} footer={<SiteFooter site={site} />}>
        {children}
      </PageShell>
      <Analytics />
    </SiteRoot>
  );
}
