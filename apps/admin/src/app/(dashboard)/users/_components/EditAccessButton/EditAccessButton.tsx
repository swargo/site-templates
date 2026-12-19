'use client';

import { userAccessSchema, type UserAccess } from '@site-templates/auth/schema';
import { Button, Dialog, DialogClose, Stack, Text } from '@swargo/design-system';
import { useDialogForm } from '@/hooks/useDialogForm';
import { AccessFields, type AreaOption } from '../AccessFields';
import { saveAccessAction } from '../../actions';

/** Change a user's role and areas, in a dialog. */
export function EditAccessButton({ id, name, access, areas, isYou }: { id: string; name: string; access: UserAccess; areas: AreaOption[]; isYou: boolean }) {
  const form = useDialogForm(userAccessSchema, access, (values) => saveAccessAction(id, values), 'Access saved');
  return (
    <Dialog
      title={`${name}’s access`}
      size="md"
      open={form.open}
      onOpenChange={form.onOpenChange}
      trigger={
        <Button variant="ghost" size="sm">
          Edit access
        </Button>
      }
    >
      <form onSubmit={form.submit} noValidate>
        <Stack gap={5}>
          <AccessFields value={form.values} onChange={form.set} areas={areas} errors={form.errors} lockRole={isYou} />
          <Text size="sm" tone="muted">
            To limit staff to their own posts or bookings, link them to their author or staff profile from the Blog or Booking pages.
          </Text>
          <Stack direction="row" gap={3} justify="end">
            <DialogClose>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={form.pending}>
              {form.pending ? 'Saving…' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Dialog>
  );
}
