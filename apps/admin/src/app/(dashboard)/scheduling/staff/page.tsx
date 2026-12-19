import { listAdminStaff } from '@site-templates/booking';
import { WEEK_FROM_MONDAY, WEEKDAYS } from '@site-templates/booking/format';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Avatar, Badge, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { onlyOwn, requireScheduling } from '@/lib/session';

export const metadata: Metadata = { title: 'Staff' };

type Row = Awaited<ReturnType<typeof listAdminStaff>>[number];

export default async function StaffPage() {
  const { staffId } = await requireScheduling();
  // Staff linked to a staff profile see only themselves.
  const staff = onlyOwn(await listAdminStaff(), staffId);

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
    { key: 'login', header: 'Admin login', cell: (s) => s.userName ?? '' },
    { key: 'status', header: 'Status', cell: (s) => (s.active ? <Badge tone="success">Takes bookings</Badge> : <Badge>Off</Badge>) },
  ];

  return (
    <Table
      title="Staff"
      description="The people customers book with, each with their own hours and services. A one-person business has one."
      actions={staffId ? undefined : <ButtonLink href="/scheduling/staff/new">Add staff member</ButtonLink>}
      columns={columns}
      rows={staff}
      getRowKey={(s) => s.id}
      empty="No staff yet. Add yourself (or whoever takes bookings), with hours and services."
    />
  );
}
