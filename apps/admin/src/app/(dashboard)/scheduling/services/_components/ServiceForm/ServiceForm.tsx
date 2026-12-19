'use client';

import { LIMITS, serviceSchema, type ServiceInput } from '@site-templates/booking/schema';
import { inputProps } from '@site-templates/shared/validation';
import { Button, Dialog, DialogClose, Field, Input, Stack, Switch, Textarea } from '@swargo/design-system';
import { CheckboxGroup } from '@/components/CheckboxGroup';
import { useDialogForm } from '@/hooks/useDialogForm';
import { saveServiceAction } from '../../../actions';

const EMPTY: ServiceInput = { name: '', description: '', durationMinutes: '60', price: '0', active: true, staffIds: [] };

/** Add a service (no service) or edit one, in a dialog, with who offers it. */
export function ServiceForm({ service, staff }: { service?: ServiceInput & { id: string }; staff: { id: string; name: string }[] }) {
  const form = useDialogForm(serviceSchema, service ?? { ...EMPTY, staffIds: staff.map((s) => s.id) }, (values) => saveServiceAction(values, service?.id), service ? 'Service saved' : 'Service added');
  const { values, set, errors, field } = form;

  return (
    <Dialog
      title={service ? `Edit ${service.name}` : 'Add service'}
      size="md"
      open={form.open}
      onOpenChange={form.onOpenChange}
      trigger={
        <Button variant={service ? 'ghost' : 'primary'} size={service ? 'sm' : 'md'}>
          {service ? 'Edit' : 'Add service'}
        </Button>
      }
    >
      <form onSubmit={form.submit} noValidate>
        <Stack gap={4}>
          <Field label="Name" error={errors.name} required>
            <Input {...field('name')} maxLength={LIMITS.name} />
          </Field>
          <Field label="Description" hint="Shown on the booking page." error={errors.description}>
            <Textarea {...field('description')} rows={2} maxLength={LIMITS.description} />
          </Field>
          <Stack direction="row" gap={4}>
            <Field label="Length" hint="Minutes" error={errors.durationMinutes} required>
              <Input {...field('durationMinutes')} inputMode="numeric" />
            </Field>
            <Field label="Price" hint="0 for free" error={errors.price} required>
              <Input {...field('price')} {...inputProps.price} />
            </Field>
          </Stack>
          <CheckboxGroup
            legend="Offered by"
            options={staff.map((s) => ({ value: s.id, label: s.name }))}
            value={values.staffIds}
            onChange={(staffIds) => set({ staffIds })}
            empty="Add staff first, under Staff."
          />
          <Switch label="Bookable" description="Off hides it from the booking page." checked={values.active} onChange={(e) => set({ active: e.target.checked })} />
          <Stack direction="row" gap={3} justify="end">
            <DialogClose>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={form.pending}>
              {form.pending ? 'Saving…' : 'Save'}
            </Button>
          </Stack>
        </Stack>
      </form>
    </Dialog>
  );
}
