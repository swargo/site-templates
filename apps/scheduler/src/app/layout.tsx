import { SiteRoot, siteMetadata } from '@site-templates/site-kit';
import { Analytics } from '@vercel/analytics/next';
import type { ReactNode } from 'react';
import { site } from '@/site.config';

export const metadata = siteMetadata(site);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRoot site={site}>
      {children}
      <Analytics />
    </SiteRoot>
  );
}
