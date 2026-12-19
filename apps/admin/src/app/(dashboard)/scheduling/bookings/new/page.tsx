import { getStaffIdForUser, listAdminServices, listStaffOptions } from '@site-templates/booking';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session';
import { NewBookingForm } from './NewBookingForm';

export const metadata: Metadata = { title: 'Add booking' };

export default async function NewBookingPage() {
  const user = await requireUser();
  const [services, staff, myStaffId] = await Promise.all([listAdminServices(), listStaffOptions(), getStaffIdForUser(user.id)]);
  return (
    <Stack gap={6}>
      <Heading level={1} size="3xl">
        Add booking
      </Heading>
      <NewBookingForm
        services={services.map((s) => ({ id: s.id, name: s.name, staffIds: s.staffIds }))}
        staff={staff.filter((s) => s.active)}
        myStaffId={myStaffId}
      />
    </Stack>
  );
}
