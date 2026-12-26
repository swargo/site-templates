import { listAdminServices, listStaffOptions } from '@site-templates/booking';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { onlyOwn, requireScheduling } from '@/lib/session';
import { NewBookingForm } from './_components/NewBookingForm';

export const metadata: Metadata = { title: 'Add booking' };

export default async function NewBookingPage() {
  const { myStaffId, staffId: own } = await requireScheduling();
  const [allServices, allStaff] = await Promise.all([listAdminServices(), listStaffOptions()]);
  // Staff linked to a staff profile add bookings with themselves, for the services they offer.
  const staff = onlyOwn(allStaff.filter((s) => s.bookable), own);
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
