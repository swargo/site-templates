import { isUuid } from '@site-templates/shared/validation';
import { Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/PageHeader';
import { requireScheduling } from '@/lib/session';
import { StaffSettings, staffForEdit } from '../../_components/StaffSettings';

export const metadata: Metadata = { title: 'Edit staff member' };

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
      <PageHeader parent={{ label: 'Staff', href: '/scheduling/staff' }} current={member.values.name} title="Edit staff member" size="3xl" />
      <StaffSettings id={id} user={user} ownProfile={false} />
    </Stack>
  );
}
