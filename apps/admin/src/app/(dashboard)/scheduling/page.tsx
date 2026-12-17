import { FEATURES } from '@site-templates/site-kit';
import { TextLink } from '@site-templates/site-kit/links';
import { Container, EmptyState } from '@swargo/design-system';
import { CalendarIcon } from '@swargo/design-system/icons/CalendarIcon';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Booking' };

// Placeholder: this section is built in a later phase (see README).
export default async function BookingAdminPage() {
  await requireUser();
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <EmptyState
        icon={CalendarIcon}
        headingLevel={1}
        title="Booking management is coming soon"
        description="Services, opening hours and bookings will be managed here."
        action={
          <TextLink href={`${FEATURES.scheduling.path}/admin`} native>
            Open the current booking calendar
          </TextLink>
        }
        bordered
      />
    </Container>
  );
}
