import { Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader';
import { requireArea } from '@/lib/session';
import { emptyProduct, ProductEditor } from '../_components/ProductEditor';

export const metadata: Metadata = { title: 'Add product' };

export default async function NewProductPage() {
  await requireArea('shop');
  return (
    <Stack gap={6}>
      <PageHeader parent={{ label: 'Products', href: '/shop/products' }} current="Add product" title="Add product" />
      <ProductEditor initial={emptyProduct} images={[]} />
    </Stack>
  );
}
