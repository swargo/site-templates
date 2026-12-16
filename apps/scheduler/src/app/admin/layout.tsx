import { Header, PageShell } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { site } from '@/site.config';

export const metadata: Metadata = { title: { default: 'Admin', template: `%s | Admin | ${site.name}` }, robots: { index: false } };

/** Staff-facing pages, behind the auth check in src/proxy.ts. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <PageShell
      header={
        <Header
          logo={`${site.name} Admin`}
          homeHref="/admin"
          linkAs={Link}
          links={[
            { label: 'Calendar', href: '/admin' },
            { label: 'Bookings', href: '/admin/bookings' },
            { label: 'View site', href: '/' },
          ]}
        />
      }
    >
      {children}
    </PageShell>
  );
}
