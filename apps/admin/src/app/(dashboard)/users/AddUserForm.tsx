'use client';

import { newUserSchema, type UserAccess } from '@site-templates/auth/schema';
import { inputProps, passwordHint } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Alert, Button, Card, Field, Input, PasswordInput, Stack } from '@swargo/design-system';
import { useActionState, useState } from 'react';
import { AccessFields, type AreaOption } from './AccessFields';
import { addUser, type AddUserState } from './actions';

/** Role and areas, starting as staff with none. Inside the keyed form, so each add starts it over. */
function NewUserAccess({ areas }: { areas: AreaOption[] }) {
  const [access, setAccess] = useState<UserAccess>({ role: 'staff', areas: [] });
  return <AccessFields value={access} onChange={setAccess} areas={areas} />;
}

export function AddUserForm({ areas }: { areas: AreaOption[] }) {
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
            <PasswordInput name="password" {...inputProps.newPassword} />
          </Field>
          <NewUserAccess areas={areas} />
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
