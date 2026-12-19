import { Container, Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { CartView } from './_components/CartView';

export const metadata: Metadata = { title: 'Cart' };

export default function CartPage() {
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Your cart
        </Heading>
        <CartView />
      </Stack>
    </Container>
  );
}
