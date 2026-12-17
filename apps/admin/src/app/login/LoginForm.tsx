'use client';

import { signInSchema } from '@site-templates/auth/schema';
import { inputProps } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Alert, Button, Field, Input, Stack } from '@swargo/design-system';
import { useActionState } from 'react';
import { signIn, type LoginState } from './actions';

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  const { errors, formProps } = useFormValidation(signInSchema, { serverErrors: state.errors });
  return (
    <form action={action} {...formProps}>
      <Stack gap={5}>
        {state.error && <Alert tone="danger">{state.error}</Alert>}
        <Field label="Email" required error={errors.email}>
          <Input name="email" autoComplete="username" defaultValue={state.email} {...inputProps.email} />
        </Field>
        <Field label="Password" required error={errors.password}>
          <Input name="password" autoComplete="current-password" {...inputProps.password} />
        </Field>
        <Button type="submit" size="lg" fullWidth disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </Stack>
    </form>
  );
}
