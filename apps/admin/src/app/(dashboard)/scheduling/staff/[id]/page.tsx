import { getStaffForEdit, listServiceOptions } from '@site-templates/booking';
import { formatWhen, zoneLabel } from '@site-templates/booking/format';
import { isUuid } from '@site-templates/shared/validation';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { allowOnly, linkableUsers, requireScheduling } from '@/lib/session';
import { StaffEditor } from '../_components/StaffEditor';
import { TimeOff } from './_components/TimeOff';

export const metadata: Metadata = { title: 'Staff member' };

export default async function StaffMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, staffId } = await requireScheduling();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  allowOnly(staffId, id);
  const [member, services, users] = await Promise.all([getStaffForEdit(id), listServiceOptions(), linkableUsers(user)]);
  if (!member) notFound();
  const tz = member.timeZone;

  return (
    <Stack gap={8}>
      <Heading level={1} size="3xl">
        {member.values.name}
      </Heading>
      {/* Keyed by the saved values, so a save (router.refresh) starts the form from them. */}
      <StaffEditor key={JSON.stringify(member.values)} id={id} initial={member.values} photo={member.photo} services={services} users={users} ownProfile={Boolean(staffId)} timeZone={tz} />
      <TimeOff
        staffId={id}
        zone={zoneLabel(tz)}
        rows={member.timeOff.map((t) => ({ id: t.id, from: formatWhen(t.startsAt, tz), to: formatWhen(t.endsAt, tz), note: t.note }))}
      />
    </Stack>
  );
}
