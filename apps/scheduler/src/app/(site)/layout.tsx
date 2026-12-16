import { SiteFooter, SiteHeader } from '@site-templates/site-kit';
import { PageShell } from '@swargo/design-system';
import type { ReactNode } from 'react';
import { site } from '@/site.config';

/** Public, client-facing pages. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <PageShell header={<SiteHeader site={site} />} footer={<SiteFooter site={site} />}>
      {children}
    </PageShell>
  );
}
