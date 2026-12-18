import { Container, Heading, Pagination, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductGrid } from '@/components/ProductGrid';
import { getProducts } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Shop all' };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const { products, pageCount } = await getProducts({ page });
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Shop all
        </Heading>
        <ProductGrid products={products} label="Products" priorityRow={page === 1} />
        {pageCount > 1 && (
          <Pagination page={page} pageCount={pageCount} getHref={(p) => (p > 1 ? `/products?page=${p}` : '/products')} linkAs={Link} label="Product pages" />
        )}
      </Stack>
    </Container>
  );
}
