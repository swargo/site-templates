'use client';

import { Alert, Button, Card, Field, Input, Stack } from '@swargo/design-system';
import { useActionState } from 'react';
import { addUser, type AddUserState } from './actions';

export function AddUserForm() {
  const [state, action, pending] = useActionState<AddUserState, FormData>(addUser, { status: 'idle' });
  const typed = state.status === 'error' ? state : undefined;
  return (
    <Card variant="outlined" title="Add a user" headingLevel={2}>
      {/* key: clears the fields after each successful add. */}
      <form action={action} key={state.status === 'added' ? state.email : 'form'}>
        <Stack gap={5}>
          {state.status === 'error' && <Alert tone="danger">{state.message}</Alert>}
          {state.status === 'added' && (
            <Alert tone="success">{state.email} can now sign in. Share their password with them privately.</Alert>
          )}
          <Field label="Name" required>
            <Input name="name" autoComplete="off" defaultValue={typed?.name} />
          </Field>
          <Field label="Email" required>
            <Input name="email" type="email" autoComplete="off" defaultValue={typed?.email} />
          </Field>
          <Field label="Password" hint="At least 12 characters." required>
            <Input name="password" type="password" autoComplete="new-password" />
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
