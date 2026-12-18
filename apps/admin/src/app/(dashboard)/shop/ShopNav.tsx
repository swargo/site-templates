'use client';

import { Stack } from '@swargo/design-system';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './ShopNav.module.css';

const LINKS = [
  { href: '/shop/products', label: 'Products' },
  { href: '/shop/orders', label: 'Orders' },
  { href: '/shop/settings', label: 'Settings' },
];

/** The shop section's pages. */
export function ShopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Shop" className={styles.nav}>
      <Stack as="ul" direction="row" gap={6}>
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} aria-current={pathname.startsWith(link.href) ? 'page' : undefined}>
              {link.label}
            </Link>
          </li>
        ))}
      </Stack>
    </nav>
  );
}
