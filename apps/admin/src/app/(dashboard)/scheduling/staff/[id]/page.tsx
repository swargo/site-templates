import { isUuid } from '@site-templates/shared/validation';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { requireScheduling } from '@/lib/session';
import { StaffSettings, staffForEdit } from '../../_components/StaffSettings';

export const metadata: Metadata = { title: 'Staff member' };

export default async function StaffMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, staffId } = await requireScheduling();
  // Staff linked to a staff profile manage it under User settings, and can't open anyone else's.
  if (staffId) redirect('/scheduling/settings');
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const member = await staffForEdit(id);
  if (!member) notFound();
  return (
    <Stack gap={8}>
      <Heading level={1} size="3xl">
        {member.values.name}
      </Heading>
      <StaffSettings id={id} user={user} ownProfile={false} />
    </Stack>
  );
}
