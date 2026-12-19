'use client';

import { zoneLabel } from '@site-templates/booking/format';
import { SlotPicker } from '@site-templates/booking/slot-picker';
import { Alert, Button, Dialog, DialogClose, Heading, Stack, Text, toast } from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { cancel, reschedule, rescheduleCalendar, rescheduleSlots } from '../../actions';

type CalendarInfo = NonNullable<Awaited<ReturnType<typeof rescheduleCalendar>>>;

/** Reschedule (a new time with the same person) or cancel, from the customer's link. */
export function ManageBooking({ token, cutoffHours }: { token: string; cutoffHours: number }) {
  const router = useRouter();
  const [calendar, setCalendar] = useState<CalendarInfo>();
  const [start, setStart] = useState('');
  const [error, setError] = useState('');
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();

  /** Runs a change: its error shows above, or it's confirmed and the page reloads its details. */
  const run = (action: () => Promise<string | void>, message: string) =>
    startSaving(async () => {
      setError('');
      const failed = await action();
      if (failed) return setError(failed);
      toast({ title: message, tone: 'success' });
      setCalendar(undefined);
      router.refresh();
    });

  return (
    <Stack gap={6}>
      {error && <Alert tone="danger" title={error} />}
      {cutoffHours > 0 && <Text tone="muted">You can change or cancel online until {cutoffHours} hours before.</Text>}

      {!calendar ? (
        <Stack direction="row" gap={3} wrap>
          <Button onClick={() => startLoading(async () => setCalendar(await rescheduleCalendar(token)))} disabled={loading}>
            {loading ? 'Loading…' : 'Reschedule'}
          </Button>
          <Dialog
            title="Cancel this booking?"
            description="We’ll email you to confirm. You can book again any time."
            size="sm"
            trigger={<Button variant="secondary">Cancel booking</Button>}
            footer={
              <Stack direction="row" gap={3} justify="end">
                <DialogClose>
                  <Button variant="secondary">Keep it</Button>
                </DialogClose>
                <Button variant="danger" disabled={saving} onClick={() => run(() => cancel(token), 'Your booking is cancelled')}>
                  {saving ? 'Cancelling…' : 'Cancel booking'}
                </Button>
              </Stack>
            }
          />
        </Stack>
      ) : (
        <Stack gap={6}>
          <Heading level={2} size="xl">
            Choose a new time
          </Heading>
          <Text tone="muted">Times are in {zoneLabel(calendar.timeZone)} time.</Text>
          <SlotPicker calendar={calendar} loadSlots={(date) => rescheduleSlots(token, date)} value={start} onChange={setStart} />
          <Stack direction="row" gap={3} wrap>
            <Button variant="secondary" onClick={() => setCalendar(undefined)}>
              Back
            </Button>
            <Button disabled={!start || saving} onClick={() => run(() => reschedule(token, start), 'Your booking has moved')}>
              {saving ? 'Saving…' : 'Move to this time'}
            </Button>
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}
