'use client';

import { LIMITS, timeOffSchema, type TimeOffInput } from '@site-templates/booking/schema';
import { Button, Dialog, DialogClose, Field, Input, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useDialogForm } from '@/hooks/useDialogForm';
import { addTimeOffAction, deleteTimeOffAction } from '../../../../actions';

interface Row {
  id: string;
  /** Already formatted in the business's time zone. */
  from: string;
  to: string;
  note: string;
}

const EMPTY: TimeOffInput = { from: '', to: '', note: '' };

/** Upcoming time off for one staff member, with add and remove. Times are the business's. */
export function TimeOff({ staffId, rows, zone }: { staffId: string; rows: Row[]; zone: string }) {
  const form = useDialogForm(timeOffSchema, EMPTY, (values) => addTimeOffAction(staffId, values), 'Time off added');
  const { errors, field } = form;
  const columns: TableColumn<Row>[] = [
    { key: 'from', header: 'From', cell: (r) => r.from },
    { key: 'to', header: 'Until', cell: (r) => r.to },
    { key: 'note', header: 'Note', cell: (r) => r.note },
    {
      key: 'actions',
      header: <span className="ds-visually-hidden">Actions</span>,
      align: 'end',
      cell: (r) => (
        <ConfirmDialog
          title="Remove this time off?"
          description="Those times become bookable again."
          confirmLabel="Remove"
          trigger={
            <Button variant="ghost" size="sm">
              Remove
            </Button>
          }
          onConfirm={() => deleteTimeOffAction(r.id)}
        />
      ),
    },
  ];

  const add = (
    <Dialog title="Add time off" size="sm" open={form.open} onOpenChange={form.onOpenChange} trigger={<Button variant="secondary">Add time off</Button>}>
      <form onSubmit={form.submit} noValidate>
        <Stack gap={4}>
          <Text tone="muted">In {zone} time. Existing bookings in this time stay: move or cancel them separately.</Text>
          <Field label="From" error={errors.from} required>
            <Input type="datetime-local" {...field('from')} />
          </Field>
          <Field label="Until" error={errors.to} required>
            <Input type="datetime-local" {...field('to')} />
          </Field>
          <Field label="Note" hint="Optional, like Vacation. Only seen here." error={errors.note}>
            <Input {...field('note')} maxLength={LIMITS.note} />
          </Field>
          <Stack direction="row" gap={3} justify="end">
            <DialogClose>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={form.pending}>
              {form.pending ? 'Adding…' : 'Add'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Dialog>
  );

  return (
    <Table
      title="Time off"
      description="Holidays and other times they can’t be booked."
      actions={add}
      columns={columns}
      rows={rows}
      getRowKey={(r) => r.id}
      empty="None coming up."
    />
  );
}
