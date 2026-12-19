import { listAdminServices, listStaffOptions } from '@site-templates/booking';
import { formatDuration, formatPrice } from '@site-templates/booking/format';
import { centsToInput } from '@site-templates/shared/validation';
import { Badge, Stack, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { DeleteButton } from '@/components/DeleteButton';
import { requireWholeTeam } from '@/lib/session';
import { deleteServiceAction } from '../actions';
import { ServiceForm } from './_components/ServiceForm';

export const metadata: Metadata = { title: 'Services' };

type Row = Awaited<ReturnType<typeof listAdminServices>>[number];

export default async function ServicesPage() {
  await requireWholeTeam();
  const [services, team] = await Promise.all([listAdminServices(), listStaffOptions()]);
  const staff = team.filter((s) => s.active);
  const names = (ids: string[]) => team.filter((s) => ids.includes(s.id)).map((s) => s.name).join(', ');

  const columns: TableColumn<Row>[] = [
    { key: 'name', header: 'Service', cell: (s) => s.name },
    { key: 'length', header: 'Length', cell: (s) => formatDuration(s.durationMinutes) },
    { key: 'price', header: 'Price', align: 'end', cell: (s) => formatPrice(s.price) },
    { key: 'staff', header: 'Offered by', cell: (s) => names(s.staffIds) || <Badge tone="warning">Nobody</Badge> },
    { key: 'upcoming', header: 'Upcoming', align: 'end', cell: (s) => s.upcoming },
    { key: 'status', header: 'Status', cell: (s) => (s.active ? <Badge tone="success">Bookable</Badge> : <Badge>Hidden</Badge>) },
    {
      key: 'actions',
      header: <span className="ds-visually-hidden">Actions</span>,
      align: 'end',
      cell: (s) => (
        <Stack direction="row" gap={2} justify="end">
          <ServiceForm
            service={{ id: s.id, name: s.name, description: s.description, durationMinutes: String(s.durationMinutes), price: centsToInput(s.price), active: s.active, staffIds: s.staffIds }}
            staff={staff}
          />
          <DeleteButton name={s.name} description="Services with bookings can’t be deleted: hide them instead." onDelete={deleteServiceAction.bind(null, s.id)} />
        </Stack>
      ),
    },
  ];

  return (
    <Table
      title="Services"
      description="What customers can book. A service shows on the booking page once it’s bookable and someone offers it."
      actions={<ServiceForm staff={staff} />}
      columns={columns}
      rows={services}
      getRowKey={(s) => s.id}
      empty="No services yet. Add one to start taking bookings."
    />
  );
}
