'use client';

import { LIMITS, timeOffSchema, type TimeOffInput } from '@site-templates/booking/schema';
import { Button, Dialog, DialogClose, Field, Input, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useDialogForm } from '@/hooks/useDialogForm';
import { addTimeOffAction, deleteTimeOffAction } from '../../../actions';

interface Row {
  id: string;
  /** Already formatted in the business's time zone. */
  from: string;
  to: string;
  note: string;
}

const EMPTY: TimeOffInput = { from: '', to: '', note: '' };

/** The user's own upcoming time off, with add and remove. `zone` is the business's time zone, in words. */
export function TimeOffTable({ rows, zone }: { rows: Row[]; zone: string }) {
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

  return (
    <Table
      title="Upcoming"
      description="Holidays and other times you can’t be booked."
      actions={<AddTimeOff zone={zone} />}
      columns={columns}
      rows={rows}
      getRowKey={(r) => r.id}
      empty="None coming up."
    />
  );
}

/** Its own component, so typing in the dialog doesn't re-render the table. */
function AddTimeOff({ zone }: { zone: string }) {
  const form = useDialogForm(timeOffSchema, EMPTY, addTimeOffAction, 'Time off added');
  const { errors, field } = form;
  return (
    <Dialog title="Add time off" size="sm" open={form.open} onOpenChange={form.onOpenChange} trigger={<Button>Add time off</Button>}>
      <form onSubmit={form.submit} noValidate>
        <Stack gap={4}>
          <Text tone="muted">In {zone} time. Existing bookings in this time stay: move or cancel them separately.</Text>
          <Field label="From" error={errors.from} required>
            <Input type="datetime-local" {...field('from')} />
          </Field>
          <Field label="Until" error={errors.to} required>
            <Input type="datetime-local" {...field('to')} />
          </Field>
          <Field label="Note" hint="Optional, like Vacation. Only seen in the admin." error={errors.note}>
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
}
