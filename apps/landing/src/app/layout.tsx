import { SiteRoot, siteMetadata } from '@site-templates/site-kit';
import { Header, PageShell } from '@swargo/design-system';
import { Analytics } from '@vercel/analytics/next';
import type { ReactNode } from 'react';
import { site } from '@/site.config';

export const metadata = siteMetadata(site);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRoot site={site}>
      {/* Plain <a> links (no linkAs): each template is its own app. */}
      <PageShell header={<Header logo={site.name} homeHref="/" links={site.nav} />}>{children}</PageShell>
      <Analytics />
    </SiteRoot>
  );
}
