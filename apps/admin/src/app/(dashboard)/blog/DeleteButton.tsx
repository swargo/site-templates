'use client';

import { Button } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';

/** Deletes an author or category after asking; shows why when it's still in use. */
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
