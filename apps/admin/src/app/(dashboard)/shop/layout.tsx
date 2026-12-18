import { Container, Stack } from '@swargo/design-system';
import type { ReactNode } from 'react';
import { ShopNav } from './ShopNav';

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <ShopNav />
        {children}
      </Stack>
    </Container>
  );
}
