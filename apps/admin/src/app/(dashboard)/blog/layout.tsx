import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';
import { requireBlog } from '@/lib/session';

const LINKS = [
  { href: '/blog/posts', label: 'Posts' },
  { href: '/blog/authors', label: 'Authors' },
  { href: '/blog/categories', label: 'Categories' },
];

/** The pages check access themselves too: a layout doesn't re-run on every navigation. */
export default async function BlogLayout({ children }: { children: ReactNode }) {
  const { authorId } = await requireBlog();
  // Staff limited to their own posts don't manage the shared categories.
  return (
    <SectionLayout label="Blog" links={authorId ? LINKS.filter((l) => l.href !== '/blog/categories') : LINKS} hideUnder={['/blog/posts/']}>
      {children}
    </SectionLayout>
  );
}
