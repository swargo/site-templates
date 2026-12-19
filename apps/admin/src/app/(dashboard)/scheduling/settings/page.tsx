import { getSettings } from '@site-templates/booking';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/session';
import { SettingsForm } from './_components/SettingsForm';

export const metadata: Metadata = { title: 'Booking settings' };

export default async function BookingSettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  // Every zone the server knows, with the current one kept even if it isn't listed.
  const zones = Intl.supportedValuesOf('timeZone');
  const timeZones = zones.includes(s.timeZone) ? zones : [s.timeZone, ...zones];
  return (
    <Stack gap={6}>
      <Heading level={1} size="3xl">
        Booking settings
      </Heading>
      <SettingsForm
        timeZones={timeZones}
        initial={{
          timeZone: s.timeZone,
          slotInterval: String(s.slotInterval),
          bookingWindowDays: String(s.bookingWindowDays),
          minNoticeHours: String(s.minNoticeHours),
          flexible: s.flexible,
          flexibleGapMinutes: String(s.flexibleGapMinutes),
          cancelCutoffHours: String(s.cancelCutoffHours),
          notifyEmail: s.notifyEmail ?? '',
        }}
      />
    </Stack>
  );
}
