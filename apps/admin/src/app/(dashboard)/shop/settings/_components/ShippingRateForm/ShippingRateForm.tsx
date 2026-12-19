'use client';

import { shippingRateSchema } from '@site-templates/shop/schema';
import { inputProps } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Button, Checkbox, Dialog, DialogClose, Field, Input, Stack, toast } from '@swargo/design-system';
import { useState, useTransition } from 'react';
import { saveShippingRateAction } from '../../actions';

/** Form values as text, for editing an existing rate. */
export type RateValues = { id: string; name: string; amount: string; freeOver: string; minDays: string; maxDays: string; active: boolean };

/** Add a shipping rate (no rate) or edit one, in a dialog. */
export function ShippingRateForm({ rate }: { rate?: RateValues }) {
  const [open, setOpen] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Record<string, string>>>();
  const [pending, startTransition] = useTransition();
  const { errors, formProps, handleSubmit, reset } = useFormValidation(shippingRateSchema, { serverErrors });

  const submit = handleSubmit((_, form) => {
    const data = new FormData(form);
    startTransition(async () => {
      const result = await saveShippingRateAction(rate?.id, data);
      if (!result.ok) return setServerErrors(result.errors);
      toast({ title: rate ? 'Shipping rate saved' : 'Shipping rate added', tone: 'success' });
      setOpen(false);
      reset();
    });
  });

  return (
    <Dialog
      title={rate ? `Edit ${rate.name}` : 'Add shipping rate'}
      size="md"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant={rate ? 'ghost' : 'primary'} size={rate ? 'sm' : 'md'}>
          {rate ? 'Edit' : 'Add rate'}
        </Button>
      }
    >
      <form {...formProps} onSubmit={submit}>
        <Stack gap={4}>
          <Field label="Name" hint="Shown at checkout, like Standard or Express." error={errors.name} required>
            <Input name="name" defaultValue={rate?.name} maxLength={60} />
          </Field>
          <Field label="Price" hint="0 for free shipping." error={errors.amount} required>
            <Input name="amount" {...inputProps.price} defaultValue={rate?.amount} />
          </Field>
          <Field label="Free on orders over" hint="Optional. Leave empty to always charge." error={errors.freeOver}>
            <Input name="freeOver" {...inputProps.price} defaultValue={rate?.freeOver} />
          </Field>
          <Stack direction="row" gap={4}>
            <Field label="Arrives in at least (days)" error={errors.minDays}>
              <Input name="minDays" {...inputProps.stock} defaultValue={rate?.minDays} />
            </Field>
            <Field label="At most (days)" error={errors.maxDays}>
              <Input name="maxDays" {...inputProps.stock} defaultValue={rate?.maxDays} />
            </Field>
          </Stack>
          <Checkbox name="active" label="Offer at checkout" defaultChecked={rate?.active ?? true} error={errors.active} />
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
