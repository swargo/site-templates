import { getSettings } from '@site-templates/booking';
import { Heading, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import { requireSchedulingAdmin } from '@/lib/session';
import { SettingsForm } from './_components/SettingsForm';

export const metadata: Metadata = { title: 'Business settings' };

export default async function BusinessSettingsPage() {
  await requireSchedulingAdmin();
  const s = await getSettings();
  // The current zone is kept even if the list doesn't have it.
  const zones = Intl.supportedValuesOf('timeZone');
  const timeZones = zones.includes(s.timeZone) ? zones : [s.timeZone, ...zones];
  return (
    <Stack gap={6}>
      <Heading level={1} size="3xl">
        Business settings
      </Heading>
      <Text tone="muted">For the whole business. Booking rules, such as start times and notice, are each person’s own, under User settings.</Text>
      <SettingsForm timeZones={timeZones} initial={{ timeZone: s.timeZone, notifyEmail: s.notifyEmail ?? '' }} />
    </Stack>
  );
}
