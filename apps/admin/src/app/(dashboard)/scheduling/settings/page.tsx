import { listUnlinkedStaff } from '@site-templates/booking';
import { Heading, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireScheduling } from '@/lib/session';
import { StaffSettings } from '../_components/StaffSettings';
import { BecomeStaff } from './_components/BecomeStaff';

export const metadata: Metadata = { title: 'User settings' };

/**
 * A staff member's own profile, hours and booking rules. Admins always have it: one who
 * isn't a staff member yet becomes one here.
 */
export default async function UserSettingsPage() {
  const { user, myStaffId } = await requireScheduling();
  if (!myStaffId && !user.isAdmin) notFound();
  return (
    <Stack gap={6}>
      <Heading level={1} size="3xl">
        User settings
      </Heading>
      {myStaffId ? (
        <>
          <Text tone="muted">How customers see you, and when and how they can book you. Your time off is under Time off.</Text>
          <StaffSettings id={myStaffId} user={user} ownProfile={!user.isAdmin} />
        </>
      ) : (
        <BecomeStaff unlinked={await listUnlinkedStaff()} />
      )}
    </Stack>
  );
}
