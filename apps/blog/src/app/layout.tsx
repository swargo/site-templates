import { SiteFooter, SiteHeader, SiteRoot, siteMetadata } from '@site-templates/site-kit';
import { PageShell } from '@swargo/design-system';
import type { ReactNode } from 'react';
import { site } from '@/site.config';

export const metadata = siteMetadata(site);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRoot site={site}>
      <PageShell header={<SiteHeader site={site} />} footer={<SiteFooter site={site} />}>
        {children}
      </PageShell>
    </SiteRoot>
  );
}
