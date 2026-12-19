import { listAdminServices, listStaffOptions } from '@site-templates/booking';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireScheduling } from '@/lib/session';
import { NewBookingForm } from './_components/NewBookingForm';

export const metadata: Metadata = { title: 'Add booking' };

export default async function NewBookingPage() {
  const { myStaffId, staffId: own } = await requireScheduling();
  const [allServices, allStaff] = await Promise.all([listAdminServices(), listStaffOptions()]);
  // Staff linked to a staff profile add bookings with themselves, for the services they offer.
  const staff = allStaff.filter((s) => s.active && (!own || s.id === own));
  const services = own ? allServices.filter((s) => s.staffIds.includes(own)) : allServices;
  return (
    <Stack gap={6}>
      <Heading level={1} size="3xl">
        Add booking
      </Heading>
      <NewBookingForm
        services={services.map((s) => ({ id: s.id, name: s.name, staffIds: s.staffIds }))}
        staff={staff}
        myStaffId={myStaffId}
      />
    </Stack>
  );
}
