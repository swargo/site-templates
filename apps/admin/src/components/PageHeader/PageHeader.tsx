import { Breadcrumbs, Heading, Stack, type HeadingSize } from '@swargo/design-system';
import Link from 'next/link';
import type { ReactNode } from 'react';

interface Props {
  /** The list this page was opened from, e.g. { label: 'Posts', href: '/blog/posts' }. */
  parent: { label: string; href: string };
  /** This page's name in the breadcrumbs, e.g. the post's title. */
  current: string;
  title: string;
  size?: HeadingSize;
  /** Shown under the heading. */
  children?: ReactNode;
}

/** An editor page's breadcrumbs and heading. */
export function PageHeader({ parent, current, title, size, children }: Props) {
  return (
    <Stack gap={2}>
      <Breadcrumbs linkAs={Link} items={[parent, { label: current }]} />
      <Heading level={1} size={size}>
        {title}
      </Heading>
      {children}
    </Stack>
  );
}
