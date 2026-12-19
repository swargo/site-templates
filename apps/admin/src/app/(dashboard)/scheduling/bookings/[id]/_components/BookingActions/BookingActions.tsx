'use client';

import { Alert, Button, Checkbox, Dialog, DialogClose, Field, NativeSelect, Stack, toast } from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { cancelAction, rescheduleAction } from '../../../../actions';
import { SlotChooser } from '../../../../_components/SlotChooser';

interface Props {
  booking: { id: string; serviceId: string; staffId: string };
  /** Who offers the booking's service. */
  staff: { id: string; name: string }[];
}

/** Move a booking (any free time, any person who offers the service) or cancel it, optionally emailing the customer. */
export function BookingActions({ booking, staff }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [staffId, setStaffId] = useState(booking.staffId);
  const [start, setStart] = useState('');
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
          setStart('');
          setStaffId(booking.staffId);
        }}
        trigger={<Button variant="secondary">Reschedule</Button>}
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
          {staff.length > 1 && (
            <Field label="With">
              <NativeSelect value={staffId} options={staff.map((s) => ({ value: s.id, label: s.name }))} onChange={(e) => setStaffId(e.target.value)} />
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
