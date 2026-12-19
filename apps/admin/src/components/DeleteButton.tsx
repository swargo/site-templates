'use client';

import { Button } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';

/** Deletes something after asking (an author, a service…); shows why when it can't (still in use). */
export function DeleteButton({ name, description, onDelete }: { name: string; description: string; onDelete: () => Promise<string | void> }) {
  return (
    <ConfirmDialog
      title={`Delete ${name}?`}
      description={description}
      confirmLabel="Delete"
      onConfirm={onDelete}
      trigger={
        <Button variant="ghost" size="sm">
          Delete
        </Button>
      }
    />
  );
}
