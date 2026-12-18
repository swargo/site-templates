import { listOrders, type OrderFilter } from '@site-templates/shop';
import { TextLink } from '@site-templates/site-kit/links';
import { Button, Chip, Input, Pagination, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { listHref } from '@/lib/list-href';
import { requireUser } from '@/lib/session';
import { Money } from '../Money';
import styles from '../products/products.module.css';
import { OrderStatus } from './status';

export const metadata: Metadata = { title: 'Orders' };

type Row = Awaited<ReturnType<typeof listOrders>>['rows'][number];
const FILTERS: { value: OrderFilter; label: string }[] = [
  { value: 'open', label: 'To ship' },
  { value: 'attention', label: 'Needs attention' },
  { value: 'fulfilled', label: 'Shipped' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'all', label: 'All' },
];

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; page?: string }> }) {
  await requireUser();
  const params = await searchParams;
  const q = params.q ?? '';
  const filter = FILTERS.find((f) => f.value === params.filter)?.value ?? 'open';
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pageCount } = await listOrders({ q, filter, page });

  const href = ({ filter: f = filter, page: p = 1 }: { filter?: OrderFilter; page?: number }) =>
    listHref('/shop/orders', { q, filter: f === 'open' ? undefined : f, page: p > 1 ? p : undefined });

  const columns: TableColumn<Row>[] = [
    { key: 'number', header: 'Order', cell: (o) => <TextLink href={`/shop/orders/${o.id}`}>#{o.number}</TextLink> },
    { key: 'date', header: 'Date', cell: (o) => formatDate(o.paidAt ?? o.createdAt) },
    { key: 'customer', header: 'Customer', cell: (o) => o.name ?? o.email ?? '' },
    { key: 'items', header: 'Items', align: 'end', cell: (o) => o.items },
    { key: 'status', header: 'Status', cell: (o) => <OrderStatus order={o} /> },
    { key: 'total', header: 'Total', align: 'end', cell: (o) => <Money cents={o.total} currency={o.currency} /> },
  ];

  return (
    <Stack gap={6}>
      <form method="get">
        {filter !== 'open' && <input type="hidden" name="filter" value={filter} />}
        <div className={styles.filters}>
          <Input name="q" type="search" defaultValue={q} placeholder="Order number, name or email" aria-label="Search orders" />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </div>
      </form>
      <Stack as="ul" direction="row" gap={2} wrap aria-label="Show">
        {FILTERS.map((f) => (
          <li key={f.value}>
            <Chip href={href({ filter: f.value })} linkAs={Link} aria-current={f.value === filter ? 'page' : undefined}>
              {f.label}
            </Chip>
          </li>
        ))}
      </Stack>
      <Table
        title="Orders"
        description={`${total.toLocaleString('en-US')} ${total === 1 ? 'order' : 'orders'}`}
        columns={columns}
        rows={rows}
        getRowKey={(o) => o.id}
        empty={q ? 'No orders match.' : 'No orders here yet. Paid orders from the shop appear here.'}
      />
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} getHref={(p) => href({ page: p })} linkAs={Link} label="Order pages" />}
    </Stack>
  );
}
