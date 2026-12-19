import { BOOKING_FILTERS, getSettings, listAdminBookings, type BookingFilter } from '@site-templates/booking';
import { formatWhen } from '@site-templates/booking/format';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Pagination, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListFilters } from '@/components/ListFilters';
import { listHref } from '@/lib/list-href';
import { requireScheduling } from '@/lib/session';
import { BookingStatus } from '../_components/BookingStatus';

export const metadata: Metadata = { title: 'Bookings' };

type Row = Awaited<ReturnType<typeof listAdminBookings>>['rows'][number];
const LABELS: Record<BookingFilter, string> = { upcoming: 'Upcoming', past: 'Past', cancelled: 'Cancelled', all: 'All' };
const FILTERS = BOOKING_FILTERS.map((value) => ({ value, label: LABELS[value] }));

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; page?: string }> }) {
  const { staffId } = await requireScheduling();
  const params = await searchParams;
  const q = params.q ?? '';
  const filter = FILTERS.find((f) => f.value === params.filter)?.value ?? 'upcoming';
  const page = Math.max(1, Number(params.page) || 1);
  const [{ rows, total, pageCount }, { timeZone }] = await Promise.all([listAdminBookings({ q, filter, page, staffId }), getSettings()]);
  const pageHref = (p: number) => listHref('/scheduling/bookings', { q, filter: filter === 'upcoming' ? undefined : filter, page: p > 1 ? p : undefined });

  const columns: TableColumn<Row>[] = [
    { key: 'when', header: 'When', cell: (b) => <TextLink href={`/scheduling/bookings/${b.id}`}>{formatWhen(b.startsAt, timeZone)}</TextLink> },
    { key: 'customer', header: 'Customer', cell: (b) => b.customerName },
    { key: 'service', header: 'Service', cell: (b) => b.service },
    { key: 'staff', header: 'With', cell: (b) => b.staff },
    { key: 'status', header: 'Status', cell: (b) => <BookingStatus status={b.status} /> },
  ];

  return (
    <Stack gap={6}>
      <ListFilters path="/scheduling/bookings" q={q} filters={FILTERS} filter={filter} defaultFilter="upcoming" placeholder="Name, email or phone" searchLabel="Search bookings" />
      <Table
        title="Bookings"
        description={`${total.toLocaleString('en-US')} ${total === 1 ? 'booking' : 'bookings'}`}
        actions={<ButtonLink href="/scheduling/bookings/new">Add booking</ButtonLink>}
        columns={columns}
        rows={rows}
        getRowKey={(b) => b.id}
        empty={q ? 'No bookings match.' : filter === 'upcoming' ? 'No upcoming bookings.' : 'No bookings here.'}
      />
      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} getHref={pageHref} linkAs={Link} label="Booking pages" />}
    </Stack>
  );
}
