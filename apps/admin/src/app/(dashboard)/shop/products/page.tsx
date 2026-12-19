import { listAdminProducts } from '@site-templates/shop';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Badge, Button, Input, Media, NativeSelect, Pagination, Stack, Table, Text, type BadgeTone, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listHref } from '@/lib/list-href';
import { requireArea } from '@/lib/session';
import { Money } from '../Money';
import list from '@/components/list.module.css';
import styles from './products.module.css';

export const metadata: Metadata = { title: 'Products' };

type Row = Awaited<ReturnType<typeof listAdminProducts>>['rows'][number];
type Status = Row['status'];

const STATUS_TONE: Record<Status, BadgeTone> = { active: 'success', draft: 'neutral', archived: 'warning' };
const STATUS_LABEL: Record<Status, string> = { active: 'Active', draft: 'Draft', archived: 'Archived' };
const isStatus = (s: string | undefined): s is Status => s === 'active' || s === 'draft' || s === 'archived';

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireArea('shop');
  const params = await searchParams;
  const q = params.q ?? '';
  const status = isStatus(params.status) ? params.status : undefined;
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pageCount } = await listAdminProducts({ q, status, page });

  const columns: TableColumn<Row>[] = [
    {
      key: 'product',
      header: 'Product',
      cell: (p) => (
        <Stack direction="row" gap={3} align="center">
          <div className={styles.thumb}>{p.imageUrl ? <Media src={p.imageUrl} alt="" ratio="1:1" rounded /> : null}</div>
          <TextLink href={`/shop/products/${p.id}`}>{p.title}</TextLink>
        </Stack>
      ),
    },
    { key: 'status', header: 'Status', cell: (p) => <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge> },
    {
      key: 'stock',
      header: 'Stock',
      align: 'end',
      cell: (p) =>
        p.stock === null ? (
          <Text tone="muted">Not tracked</Text>
        ) : (
          <Text tone={p.stock === 0 ? 'danger' : undefined}>
            {p.stock.toLocaleString('en-US')} {p.variantCount > 1 ? `across ${p.variantCount} variants` : ''}
          </Text>
        ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'end',
      cell: (p) =>
        p.variantCount ? (
          <Money cents={p.minPrice} prefix={p.maxPrice > p.minPrice ? 'From' : undefined} />
        ) : null,
    },
  ];

  return (
    <Stack gap={6}>
      <form method="get">
        <div className={list.filters}>
          <Input name="q" type="search" defaultValue={q} placeholder="Search by name or SKU" aria-label="Search products" />
          <NativeSelect
            name="status"
            aria-label="Status"
            defaultValue={status ?? ''}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'draft', label: 'Draft' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </div>
      </form>
      <Table
        title="Products"
        description={`${total.toLocaleString('en-US')} ${total === 1 ? 'product' : 'products'}${q || status ? ' found' : ''}`}
        actions={<ButtonLink href="/shop/products/new">Add product</ButtonLink>}
        columns={columns}
        rows={rows}
        getRowKey={(p) => p.id}
        empty={q || status ? 'No products match.' : 'No products yet. Add your first one.'}
      />
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} getHref={(p) => listHref('/shop/products', { q, status, page: p > 1 ? p : undefined })} linkAs={Link} label="Product pages" />}
    </Stack>
  );
}
