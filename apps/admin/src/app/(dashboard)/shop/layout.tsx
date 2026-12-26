import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';
import { requireArea } from '@/lib/session';

const LINKS = [
  { href: '/shop/products', label: 'Products' },
  { href: '/shop/orders', label: 'Orders' },
];

/** The pages check access themselves too: a layout doesn't re-run on every navigation. */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const user = await requireArea('shop');
  return (
    <SectionLayout label="Shop" links={user.isAdmin ? [...LINKS, { href: '/shop/settings', label: 'Settings' }] : LINKS} hideUnder={['/shop/products/']}>
      {children}
    </SectionLayout>
  );
}
