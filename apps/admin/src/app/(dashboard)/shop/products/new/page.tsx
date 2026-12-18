import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session';
import { emptyProduct, ProductEditor } from '../ProductEditor';

export const metadata: Metadata = { title: 'Add product' };

export default async function NewProductPage() {
  await requireUser();
    return (
    <Stack gap={6}>
      <Heading level={1}>Add product</Heading>
      <ProductEditor initial={emptyProduct} images={[]} />
    </Stack>
  );
}
