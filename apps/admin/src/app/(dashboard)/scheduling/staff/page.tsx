import { listAdminStaff } from '@site-templates/booking';
import { WEEK_FROM_MONDAY, WEEKDAYS } from '@site-templates/booking/format';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Avatar, Badge, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireScheduling } from '@/lib/session';

export const metadata: Metadata = { title: 'Staff' };

type Row = Awaited<ReturnType<typeof listAdminStaff>>[number];

export default async function StaffPage() {
  // Staff linked to a staff profile manage their own under User settings.
  if ((await requireScheduling()).staffId) redirect('/scheduling/settings');
  const staff = await listAdminStaff();

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (s) => (
        <Stack direction="row" gap={3} align="center">
          <Avatar name={s.name} src={s.photoUrl ?? undefined} size={32} aria-hidden />
          <TextLink href={`/scheduling/staff/${s.id}`}>{s.name}</TextLink>
        </Stack>
      ),
    },
    { key: 'days', header: 'Works', cell: (s) => WEEK_FROM_MONDAY.filter((d) => s.weekdays.includes(d)).map((d) => WEEKDAYS[d]!.slice(0, 3)).join(', ') || <Badge tone="warning">No hours</Badge> },
    { key: 'services', header: 'Services', cell: (s) => s.services.join(', ') || <Badge tone="warning">None</Badge> },
    { key: 'upcoming', header: 'Upcoming', align: 'end', cell: (s) => s.upcoming },
    { key: 'login', header: 'Login', cell: (s) => s.userName ?? '' },
    { key: 'status', header: 'Status', cell: (s) => (s.bookable ? <Badge tone="success">Takes bookings</Badge> : !s.userName ? <Badge tone="warning">Needs a login</Badge> : <Badge>Off</Badge>) },
  ];

  return (
    <Table
      title="Staff"
      description="The people customers book with, each with their own hours and services. A one-person business has one."
      actions={<ButtonLink href="/scheduling/staff/new">Add staff member</ButtonLink>}
      columns={columns}
      rows={staff}
      getRowKey={(s) => s.id}
      empty="No staff yet. Add yourself (or whoever takes bookings), with hours and services."
    />
  );
}
