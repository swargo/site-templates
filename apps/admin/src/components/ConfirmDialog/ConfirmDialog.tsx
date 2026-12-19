'use client';

import { Alert, Button, Dialog, DialogClose, Stack } from '@swargo/design-system';
import { useState, useTransition, type ReactElement, type ReactNode } from 'react';

interface Props {
  title: string;
  description: string;
  /** The button that opens it. */
  trigger: ReactElement<{ onClick?: (event: React.MouseEvent) => void }>;
  confirmLabel: string;
  /** The button that closes it without acting. Default "Cancel"; change it when the action is itself a cancel. */
  cancelLabel?: string;
  /** Options for the action, like an "Email the customer" checkbox. */
  children?: ReactNode;
  /** Runs the action; return an error message to show it in the dialog. */
  onConfirm: () => Promise<string | void>;
}

/** Asks before a destructive action (delete, remove), and shows its error if it fails. */
export function ConfirmDialog({ title, description, trigger, confirmLabel, cancelLabel = 'Cancel', children, onConfirm }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <Dialog
      title={title}
      description={description}
      size="sm"
      trigger={trigger}
      onOpenChange={() => setError(undefined)}
      footer={
        <Stack direction="row" gap={3} justify="end">
          <DialogClose>
            <Button variant="secondary">{cancelLabel}</Button>
          </DialogClose>
          <Button variant="danger" disabled={pending} onClick={() => startTransition(async () => setError((await onConfirm()) || undefined))}>
            {confirmLabel}
          </Button>
        </Stack>
      }
    >
      {(error || children) && (
        <Stack gap={4}>
          {error && <Alert tone="danger">{error}</Alert>}
          {children}
        </Stack>
      )}
    </Dialog>
  );
}
