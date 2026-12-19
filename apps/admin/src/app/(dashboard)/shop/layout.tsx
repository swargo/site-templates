import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';

const LINKS = [
  { href: '/shop/products', label: 'Products' },
  { href: '/shop/orders', label: 'Orders' },
  { href: '/shop/settings', label: 'Settings' },
];

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <SectionLayout label="Shop" links={LINKS}>
      {children}
    </SectionLayout>
  );
}
