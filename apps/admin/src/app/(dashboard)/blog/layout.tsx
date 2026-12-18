import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';

const LINKS = [
  { href: '/blog/posts', label: 'Posts' },
  { href: '/blog/authors', label: 'Authors' },
  { href: '/blog/categories', label: 'Categories' },
];

export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <SectionLayout label="Blog" links={LINKS}>
      {children}
    </SectionLayout>
  );
}
