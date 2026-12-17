import { SiteFooter, SiteHeader, SiteRoot, siteMetadata } from '@site-templates/site-kit';
import { PageShell } from '@swargo/design-system';
import { Analytics } from '@vercel/analytics/next';
import type { ReactNode } from 'react';
import { CartButton } from '@/components/CartButton';
import { CartProvider } from '@/components/CartProvider';
import { site } from '@/site.config';

export const metadata = siteMetadata(site);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <SiteRoot site={site}>
      <CartProvider>
        <PageShell header={<SiteHeader site={site} actions={<CartButton />} />} footer={<SiteFooter site={site} />}>
          {children}
        </PageShell>
      </CartProvider>
      <Analytics />
    </SiteRoot>
  );
}
