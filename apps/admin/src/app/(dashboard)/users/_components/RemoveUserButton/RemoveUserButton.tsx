'use client';

import { Button } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { removeUser } from '../../actions';

export function RemoveUserButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      title={`Remove ${name}?`}
      description="They won’t be able to sign in. If they’re a booking staff member, they stop taking bookings and their upcoming ones are flagged for an admin to move."
      confirmLabel="Remove"
      onConfirm={() => removeUser(id)}
      trigger={
        <Button size="sm" variant="ghost">
          Remove
        </Button>
      }
    />
  );
}
