import { listOrders, type OrderFilter } from '@site-templates/shop';
import { TextLink } from '@site-templates/site-kit/links';
import { Pagination, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListFilters } from '@/components/ListFilters';
import { formatDate } from '@/lib/format';
import { listHref } from '@/lib/list-href';
import { requireArea } from '@/lib/session';
import { Money } from '../_components/Money';
import { OrderStatus } from './_components/OrderStatus';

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
  await requireArea('shop');
  const params = await searchParams;
  const q = params.q ?? '';
  const filter = FILTERS.find((f) => f.value === params.filter)?.value ?? 'open';
  const page = Math.max(1, Number(params.page) || 1);
  const { rows, total, pageCount } = await listOrders({ q, filter, page });

  const pageHref = (p: number) => listHref('/shop/orders', { q, filter: filter === 'open' ? undefined : filter, page: p > 1 ? p : undefined });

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
      <ListFilters path="/shop/orders" q={q} filters={FILTERS} filter={filter} defaultFilter="open" placeholder="Order number, name or email" searchLabel="Search orders" />
      <Table
        title="Orders"
        description={`${total.toLocaleString('en-US')} ${total === 1 ? 'order' : 'orders'}`}
        columns={columns}
        rows={rows}
        getRowKey={(o) => o.id}
        empty={q ? 'No orders match.' : 'No orders here yet. Paid orders from the shop appear here.'}
      />
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} getHref={pageHref} linkAs={Link} label="Order pages" />}
    </Stack>
  );
}
