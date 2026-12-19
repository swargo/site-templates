'use client';

import { Button } from '@swargo/design-system';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { deleteShippingRateAction } from '../../actions';

export function DeleteRateButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      title={`Delete ${name}?`}
      description="Past orders keep the shipping they were charged. To pause a rate instead, edit it and turn it off."
      confirmLabel="Delete"
      onConfirm={() => deleteShippingRateAction(id)}
      trigger={
        <Button variant="ghost" size="sm">
          Delete
        </Button>
      }
    />
  );
}
