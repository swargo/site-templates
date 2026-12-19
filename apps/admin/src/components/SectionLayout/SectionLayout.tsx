import { Container, Stack } from '@swargo/design-system';
import type { ReactNode } from 'react';
import { SectionNav } from '../SectionNav';

/** A section with tabs (Shop, Blog): the tabs above the page being shown. */
export function SectionLayout({ label, links, children }: { label: string; links: { href: string; label: string }[]; children: ReactNode }) {
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <SectionNav label={label} links={links} />
        {children}
      </Stack>
    </Container>
  );
}
