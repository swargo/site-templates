'use client';

import { LIMITS, timeOffSchema, type TimeOffInput } from '@site-templates/booking/schema';
import { Button, Dialog, DialogClose, Field, Input, Stack, Table, Text, type TableColumn } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useDialogForm } from '@/hooks/useDialogForm';
import { addClosureAction, addTimeOffAction, deleteClosureAction, deleteTimeOffAction } from '../../actions';

interface Row {
  id: string;
  /** Already formatted in the business's time zone. */
  from: string;
  to: string;
  note: string;
}

const EMPTY: TimeOffInput = { from: '', to: '', note: '' };

const KINDS = {
  timeOff: {
    title: 'Upcoming',
    description: 'Holidays and other times you can’t be booked.',
    add: 'Add time off',
    added: 'Time off added',
    noteExample: 'Vacation',
    remove: 'Remove this time off?',
    addAction: addTimeOffAction,
    deleteAction: deleteTimeOffAction,
  },
  closure: {
    title: 'Closures',
    description: 'Public holidays and other times nobody can be booked.',
    add: 'Add closure',
    added: 'Closure added',
    noteExample: 'New Year’s Day',
    remove: 'Remove this closure?',
    addAction: addClosureAction,
    deleteAction: deleteClosureAction,
  },
};
type Kind = keyof typeof KINDS;

/**
 * Upcoming periods nobody can book, with add and remove: the user's own time off, or the
 * business's closures. `zone` is the business's time zone, in words.
 */
export function PeriodTable({ kind, rows, zone }: { kind: Kind; rows: Row[]; zone: string }) {
  const k = KINDS[kind];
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
          title={k.remove}
          description="Those times become bookable again."
          confirmLabel="Remove"
          trigger={
            <Button variant="ghost" size="sm">
              Remove
            </Button>
          }
          onConfirm={() => k.deleteAction(r.id)}
        />
      ),
    },
  ];

  return (
    <Table
      title={k.title}
      description={k.description}
      actions={<AddPeriod k={k} zone={zone} />}
      columns={columns}
      rows={rows}
      getRowKey={(r) => r.id}
      empty="None coming up."
    />
  );
}

/** Its own component, so typing in the dialog doesn't re-render the table. */
function AddPeriod({ k, zone }: { k: (typeof KINDS)[Kind]; zone: string }) {
  const form = useDialogForm(timeOffSchema, EMPTY, k.addAction, k.added);
  const { errors, field } = form;
  return (
    <Dialog title={k.add} size="sm" open={form.open} onOpenChange={form.onOpenChange} trigger={<Button>{k.add}</Button>}>
      <form onSubmit={form.submit} noValidate>
        <Stack gap={4}>
          <Text tone="muted">In {zone} time. Existing bookings in this time stay: move or cancel them separately.</Text>
          <Field label="From" error={errors.from} required>
            <Input type="datetime-local" {...field('from')} />
          </Field>
          <Field label="Until" error={errors.to} required>
            <Input type="datetime-local" {...field('to')} />
          </Field>
          <Field label="Note" hint={`Optional, like ${k.noteExample}. Only seen in the admin.`} error={errors.note}>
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
