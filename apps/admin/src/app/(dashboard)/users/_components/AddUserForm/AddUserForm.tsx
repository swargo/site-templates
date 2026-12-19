'use client';

import { newUserSchema, type UserAccess } from '@site-templates/auth/schema';
import { inputProps, passwordHint } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Alert, Button, Dialog, DialogClose, Field, Input, PasswordInput, Stack, toast } from '@swargo/design-system';
import { useActionState, useState } from 'react';
import { AccessFields, type AreaOption } from '../AccessFields';
import { addUser, type AddUserState } from '../../actions';

/** The form itself. The Dialog only renders it while open, so each opening starts empty. */
function AddUserFields({ areas, onAdded }: { areas: AreaOption[]; onAdded: () => void }) {
  const [state, action, pending] = useActionState<AddUserState, FormData>(async (prev, form) => {
    const result = await addUser(prev, form);
    if (result.status === 'added') {
      toast({ title: 'User added', description: `${result.email} can now sign in. Share their password with them privately.`, tone: 'success' });
      onAdded();
    }
    return result;
  }, { status: 'idle' });
  const typed = state.status === 'error' ? state : undefined;
  const { errors, formProps } = useFormValidation(newUserSchema, { serverErrors: typed?.errors });
  const [access, setAccess] = useState<UserAccess>({ role: 'staff', areas: [] });
  return (
    <form action={action} {...formProps}>
      <Stack gap={5}>
        {typed?.message && <Alert tone="danger">{typed.message}</Alert>}
        <Field label="Name" required error={errors.name}>
          <Input name="name" autoComplete="off" defaultValue={typed?.name} {...inputProps.name} />
        </Field>
        <Field label="Email" required error={errors.email}>
          <Input name="email" autoComplete="off" defaultValue={typed?.email} {...inputProps.email} />
        </Field>
        <Field label="Password" hint={passwordHint} required error={errors.password}>
          <PasswordInput name="password" {...inputProps.newPassword} />
        </Field>
        <AccessFields value={access} onChange={setAccess} areas={areas} />
        <Stack direction="row" gap={3} justify="end">
          <DialogClose>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button type="submit" disabled={pending}>
            {pending ? 'Adding…' : 'Add user'}
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}

/** "Add user" button, opening the form in a dialog. */
export function AddUserForm({ areas }: { areas: AreaOption[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog title="Add a user" size="md" open={open} onOpenChange={setOpen} trigger={<Button>Add user</Button>}>
      <AddUserFields areas={areas} onAdded={() => setOpen(false)} />
    </Dialog>
  );
}
