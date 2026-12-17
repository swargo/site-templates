'use client';

import { Button } from '@swargo/design-system';
import { useTransition } from 'react';
import { removeUser } from './actions';

export function RemoveUserButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => {
        if (window.confirm(`Remove ${name}? They won’t be able to sign in.`)) startTransition(() => removeUser(id));
      }}
    >
      Remove
    </Button>
  );
}
