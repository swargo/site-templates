'use client';

import { newUserSchema } from '@site-templates/auth/schema';
import { inputProps, passwordHint } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Alert, Button, Card, Field, Input, Stack } from '@swargo/design-system';
import { useActionState } from 'react';
import { addUser, type AddUserState } from './actions';

export function AddUserForm() {
  const [state, action, pending] = useActionState<AddUserState, FormData>(addUser, { status: 'idle' });
  const typed = state.status === 'error' ? state : undefined;
  const { errors, formProps } = useFormValidation(newUserSchema, { serverErrors: typed?.errors });
  return (
    <Card variant="outlined" title="Add a user" headingLevel={2}>
      {/* key: clears the fields after each successful add. */}
      <form action={action} {...formProps} key={state.status === 'added' ? state.email : 'form'}>
        <Stack gap={5}>
          {typed?.message && <Alert tone="danger">{typed.message}</Alert>}
          {state.status === 'added' && (
            <Alert tone="success">{state.email} can now sign in. Share their password with them privately.</Alert>
          )}
          <Field label="Name" required error={errors.name}>
            <Input name="name" autoComplete="off" defaultValue={typed?.name} {...inputProps.name} />
          </Field>
          <Field label="Email" required error={errors.email}>
            <Input name="email" autoComplete="off" defaultValue={typed?.email} {...inputProps.email} />
          </Field>
          <Field label="Password" hint={passwordHint} required error={errors.password}>
            <Input name="password" autoComplete="new-password" {...inputProps.newPassword} />
          </Field>
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? 'Adding…' : 'Add user'}
            </Button>
          </div>
        </Stack>
      </form>
    </Card>
  );
}
