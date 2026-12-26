import { getProductForEdit, listStockMovements } from '@site-templates/shop';
import { TextLink } from '@site-templates/site-kit/links';
import { FEATURES } from '@site-templates/site-kit';
import { Badge, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { isUuid } from '@site-templates/shared/validation';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/PageHeader';
import { formatDateTime } from '@/lib/format';
import { requireArea } from '@/lib/session';
import { ProductEditor } from '../_components/ProductEditor';

export const metadata: Metadata = { title: 'Edit product' };

type Movement = Awaited<ReturnType<typeof listStockMovements>>[number];
const REASON: Record<Movement['reason'], string> = { order: 'Order', restock: 'Restock', correction: 'Correction', refund: 'Refund' };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('shop');
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [product, movements] = await Promise.all([getProductForEdit(id), listStockMovements(id)]);
  if (!product) notFound();

  const stock = Object.fromEntries(product.input.variants.map((v) => [v.id!, Number(v.stock)]));
  const variantName = new Map(product.input.variants.map((v) => [v.id!, v.values.join(' / ') || product.input.title]));
  const columns: TableColumn<Movement>[] = [
    { key: 'when', header: 'When', cell: (m) => formatDateTime(m.createdAt) },
    { key: 'variant', header: 'Variant', cell: (m) => variantName.get(m.variantId) ?? '' },
    {
      key: 'change',
      header: 'Change',
      align: 'end',
      cell: (m) => <Badge tone={m.change > 0 ? 'success' : 'neutral'}>{m.change > 0 ? `+${m.change}` : m.change}</Badge>,
    },
    { key: 'reason', header: 'Reason', cell: (m) => (m.orderNumber ? `${REASON[m.reason]} #${m.orderNumber}` : REASON[m.reason]) },
    { key: 'note', header: 'Note', cell: (m) => m.note ?? '' },
    { key: 'by', header: 'By', cell: (m) => m.userName ?? (m.orderNumber ? 'Customer' : '') },
  ];

  return (
    <Stack gap={6}>
      <PageHeader parent={{ label: 'Products', href: '/shop/products' }} current={product.input.title} title="Edit product">
        {product.input.status === 'active' && (
          <Text>
            {/* The shop is a different app: a full page load. */}
            <TextLink href={`${FEATURES.shop.path}/products/${product.input.slug}`} native>
              View in shop
            </TextLink>
          </Text>
        )}
      </PageHeader>
      {/* Remounts after each save, so the form holds the saved ids. */}
      <ProductEditor key={product.updatedAt.toISOString()} id={id} initial={product.input} images={product.images} stock={stock} />
      <Table title="Stock history" description="The latest 20 changes." columns={columns} rows={movements} getRowKey={(m) => m.id} empty="No stock changes yet." density="compact" />
    </Stack>
  );
}
