import { Container, Stack } from '@swargo/design-system';
import type { ReactNode } from 'react';
import { SectionNav, type SectionNavProps } from '../SectionNav';

/** A section with tabs (Shop, Blog): the tabs above the page being shown. */
export function SectionLayout({ children, ...nav }: SectionNavProps & { children: ReactNode }) {
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <SectionNav {...nav} />
        {children}
      </Stack>
    </Container>
  );
}
