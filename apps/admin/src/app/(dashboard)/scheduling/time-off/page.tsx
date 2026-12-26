import { getSettings, listUpcomingTimeOff } from '@site-templates/booking';
import { formatWhen, zoneLabel } from '@site-templates/booking/format';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireOwnStaff } from '@/lib/session';
import { PeriodTable } from '../_components/PeriodTable';

export const metadata: Metadata = { title: 'Time off' };

/** The user's own upcoming time off: only for staff members (admins too, if they take bookings). */
export default async function TimeOffPage() {
  const staffId = await requireOwnStaff();
  const [rows, { timeZone: tz }] = await Promise.all([listUpcomingTimeOff(staffId), getSettings()]);

  return (
    <Stack gap={6}>
      <Heading level={1} size="3xl">
        Time off
      </Heading>
      <PeriodTable kind="timeOff" zone={zoneLabel(tz)} rows={rows.map((t) => ({ id: t.id, from: formatWhen(t.startsAt, tz), to: formatWhen(t.endsAt, tz), note: t.note }))} />
    </Stack>
  );
}
