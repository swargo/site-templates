'use client';

import { LIMITS, stockAdjustmentSchema } from '@site-templates/shop/schema';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Button, Dialog, DialogClose, Field, Input, NativeSelect, Stack, toast } from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { adjustStockAction } from '../../actions';

/** Change one variant's stock with a reason, recorded in its stock history. */
export function StockAdjuster({ variantId, name, stock }: { variantId: string; name: string; stock: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Record<'change', string>>>();
  const [pending, startTransition] = useTransition();
  const { errors, formProps, handleSubmit, reset } = useFormValidation(stockAdjustmentSchema, { serverErrors });

  const submit = handleSubmit((_, form) => {
    const data = Object.fromEntries(new FormData(form)) as { variantId: string; change: string; reason: string; note: string };
    startTransition(async () => {
      const result = await adjustStockAction(data);
      if (!result.ok) return setServerErrors(result.errors);
      toast({ title: `Stock updated for ${name}`, tone: 'success' });
      setOpen(false);
      reset();
      router.refresh();
    });
  });

  return (
    <Dialog
      title={`Adjust stock: ${name}`}
      description={`${stock.toLocaleString('en-US')} in stock now.`}
      size="sm"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="ghost" size="sm">
          Adjust
        </Button>
      }
    >
      <form {...formProps} onSubmit={submit}>
        <input type="hidden" name="variantId" value={variantId} />
        <Stack gap={4}>
          <Field label="Change" hint="Add with a number like 5, remove with -2." error={errors.change} required>
            <Input name="change" inputMode="numeric" autoComplete="off" />
          </Field>
          <Field label="Reason">
            <NativeSelect
              name="reason"
              options={[
                { value: 'restock', label: 'Restock (new delivery)' },
                { value: 'correction', label: 'Correction (count, damage, loss)' },
              ]}
            />
          </Field>
          <Field label="Note" hint="Optional, like a supplier or reason." error={errors.note}>
            <Input name="note" maxLength={LIMITS.note} />
          </Field>
          <Stack direction="row" gap={3} justify="end">
            <DialogClose>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Dialog>
  );
}
