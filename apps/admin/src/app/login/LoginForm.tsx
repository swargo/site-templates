'use client';

import { Alert, Button, Field, Input, Stack } from '@swargo/design-system';
import { useActionState } from 'react';
import { signIn, type LoginState } from './actions';

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <form action={action}>
      <Stack gap={5}>
        {state.error && <Alert tone="danger">{state.error}</Alert>}
        <Field label="Email" required>
          <Input name="email" type="email" autoComplete="username" defaultValue={state.email} />
        </Field>
        <Field label="Password" required>
          <Input name="password" type="password" autoComplete="current-password" />
        </Field>
        <Button type="submit" size="lg" fullWidth disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </Stack>
    </form>
  );
}
