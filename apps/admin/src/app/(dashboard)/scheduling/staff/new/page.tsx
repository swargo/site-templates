import { getSettings, listServiceOptions } from '@site-templates/booking';
import { DEFAULT_BOOKING_RULES } from '@site-templates/booking/schema';
import { Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/PageHeader';
import { linkableUsers, requireWholeTeam } from '@/lib/session';
import { StaffEditor } from '../../_components/StaffEditor';

export const metadata: Metadata = { title: 'Add staff member' };

/** Monday to Friday, 9 to 5: a starting point to edit. */
const WEEKDAY_HOURS = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: '09:00', end: '17:00' }));

export default async function NewStaffPage() {
  const { user } = await requireWholeTeam();
  const [services, users, settings] = await Promise.all([listServiceOptions(), linkableUsers(user), getSettings()]);
  return (
    <Stack gap={8}>
      <PageHeader parent={{ label: 'Staff', href: '/scheduling/staff' }} current="Add staff member" title="Add staff member" size="3xl" />
      <StaffEditor
        initial={{ name: '', bio: '', email: '', photoMediaId: '', userId: '', active: true, serviceIds: services.filter((s) => s.active).map((s) => s.id), hours: WEEKDAY_HOURS, ...DEFAULT_BOOKING_RULES }}
        services={services}
        users={users}
        timeZone={settings.timeZone}
      />
    </Stack>
  );
}
