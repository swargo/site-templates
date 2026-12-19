'use client';

import { changePasswordSchema } from '@site-templates/auth/schema';
import { inputProps, passwordHint } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Alert, Button, Card, Field, PasswordInput, Stack } from '@swargo/design-system';
import { useActionState } from 'react';
import { changePassword, type ChangePasswordState } from '../../actions';

/** The signed-in user changes their own password. */
export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<ChangePasswordState, FormData>(changePassword, { status: 'idle' });
  const failed = state.status === 'error' ? state : undefined;
  const { errors, formProps } = useFormValidation(changePasswordSchema, { serverErrors: failed?.errors });
  return (
    <Card variant="outlined" title="Change your password" description="Signs you out everywhere else, like other browsers and phones." headingLevel={2}>
      <form action={action} {...formProps}>
        <Stack gap={5}>
          {failed?.message && <Alert tone="danger">{failed.message}</Alert>}
          {state.status === 'changed' && (
            <Alert tone="success">
              {state.othersSignedOut ? 'Your password is changed.' : 'Your password is changed, but other devices couldn’t be signed out. Sign out on them yourself.'}
            </Alert>
          )}
          <Field label="Current password" required error={errors.currentPassword}>
            <PasswordInput name="currentPassword" {...inputProps.password} />
          </Field>
          <Field label="New password" hint={passwordHint} required error={errors.newPassword}>
            <PasswordInput name="newPassword" {...inputProps.newPassword} />
          </Field>
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? 'Changing…' : 'Change password'}
            </Button>
          </div>
        </Stack>
      </form>
    </Card>
  );
}
