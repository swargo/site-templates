'use client';

import { Stack } from '@swargo/design-system';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './SectionNav.module.css';

export interface SectionNavProps {
  label: string;
  links: { href: string; label: string }[];
  hideUnder?: string[];
}

/** Tabs for a section's pages (Shop: Products, Orders…), marking the one being shown. */
export function SectionNav({ label, links, hideUnder = [] }: SectionNavProps) {
  const pathname = usePathname();
  if (hideUnder.some((prefix) => pathname.startsWith(prefix))) return null;
  return (
    <nav aria-label={label} className={styles.nav}>
      <Stack as="ul" direction="row" gap={6}>
        {links.map((link) => (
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
