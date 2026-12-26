'use client';

import { Alert, Button, Checkbox, Dialog, DialogClose, Field, NativeSelect, Stack, toast } from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { cancelAction, rescheduleAction } from '../../../../actions';
import { SlotChooser } from '../../../../_components/SlotChooser';

interface Props {
  booking: { id: string; serviceId: string; staffId: string; start: string };
  /** Who offers the booking's service. */
  staff: { id: string; name: string }[];
  /** Its staff member can't take it: moving starts with anyone free at the same time. */
  needsReview?: boolean;
}

/** The "With" value for whoever is free at the chosen time. */
const ANYONE = '';

/** Move a booking (any free time, any person who offers the service) or cancel it, optionally emailing the customer. */
export function BookingActions({ booking, staff, needsReview }: Props) {
  const router = useRouter();
  const startStaff = needsReview ? ANYONE : booking.staffId;
  const startTime = needsReview ? booking.start : '';
  const [open, setOpen] = useState(false);
  const [staffId, setStaffId] = useState(startStaff);
  const [start, setStart] = useState(startTime);
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const done = (message: string) => {
    toast({ title: message, tone: 'success' });
    router.refresh();
  };
  const notifyBox = <Checkbox label="Email the customer" checked={notify} onChange={(e) => setNotify(e.target.checked)} />;

  return (
    <Stack direction="row" gap={3} wrap>
      <Dialog
        title="Move booking"
        size="md"
        open={open}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          setError('');
          setNotify(true);
          setStart(startTime);
          setStaffId(startStaff);
        }}
        trigger={<Button variant={needsReview ? 'primary' : 'secondary'} disabled={!staff.length}>{needsReview ? 'Move to someone else' : 'Reschedule'}</Button>}
        footer={
          <Stack direction="row" gap={3} justify="end">
            <DialogClose>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              disabled={!start || pending}
              onClick={() =>
                startTransition(async () => {
                  const failed = await rescheduleAction(booking.id, { start, staffId }, notify);
                  if (failed) return setError(failed);
                  setOpen(false);
                  done('Booking moved');
                })
              }
            >
              {pending ? 'Moving…' : 'Move booking'}
            </Button>
          </Stack>
        }
      >
        <Stack gap={4}>
          {error && <Alert tone="danger" title={error} />}
          {(staff.length > 1 || needsReview) && (
            <Field label="With" hint={staffId === ANYONE ? 'The booking goes to the first person free at the time you pick.' : undefined}>
              <NativeSelect
                value={staffId}
                options={[{ value: ANYONE, label: 'Any service provider' }, ...staff.map((s) => ({ value: s.id, label: s.name }))]}
                onChange={(e) => setStaffId(e.target.value)}
              />
            </Field>
          )}
          <SlotChooser serviceId={booking.serviceId} staffId={staffId} ignoreBookingId={booking.id} value={start} onChange={setStart} />
          {notifyBox}
        </Stack>
      </Dialog>
      <ConfirmDialog
        title="Cancel this booking?"
        description="The time becomes free for others to book."
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
        trigger={<Button variant="danger">Cancel booking</Button>}
        onConfirm={async () => {
          const failed = await cancelAction(booking.id, notify);
          if (failed) return failed;
          done('Booking cancelled');
        }}
      >
        {notifyBox}
      </ConfirmDialog>
    </Stack>
  );
}
