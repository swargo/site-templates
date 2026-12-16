import { Container, Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { ProductGrid } from '@/components/ProductGrid';
import { catalog } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Shop all' };

export default async function ProductsPage() {
  const products = await catalog.list();
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Shop all
        </Heading>
        <ProductGrid products={products} label="Products" priorityRow />
      </Stack>
    </Container>
  );
}
