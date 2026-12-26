'use client';

import { adminBookingSchema } from '@site-templates/booking/schema';
import { inputProps, validate } from '@site-templates/shared/validation';
import { Alert, Button, Card, Checkbox, Field, Input, NativeSelect, Stack, Textarea } from '@swargo/design-system';
import { useTransition } from 'react';
import { useFormState } from '@/hooks/useFormState';
import { createBookingAction } from '../../../../actions';
import { SlotChooser } from '../../../../_components/SlotChooser';

interface Props {
  services: { id: string; name: string; staffIds: string[] }[];
  staff: { id: string; name: string }[];
  /** The signed-in admin's own staff record, chosen first when it offers the service. */
  myStaffId?: string;
}

/** The "With" value for whoever is free at the chosen time. */
const ANYONE = '';

/** A booking made by the business (a phone call, a walk-in): any free time, emailing the customer if wanted. */
export function NewBookingForm({ services, staff, myStaffId }: Props) {
  // Only people taking bookings (`staff`): a service can still be linked to someone who isn't.
  const offeringFor = (serviceId: string) => staff.filter((s) => services.find((v) => v.id === serviceId)?.staffIds.includes(s.id));
  // Yourself if you offer it, else anyone (or the only person who does).
  const firstStaff = (serviceId: string) => {
    const offering = offeringFor(serviceId);
    if (myStaffId && offering.some((s) => s.id === myStaffId)) return myStaffId;
    return offering.length === 1 ? offering[0]!.id : ANYONE;
  };
  const initialService = services[0]?.id ?? '';
  const { values, set, errors, setErrors, field } = useFormState({
    serviceId: initialService,
    staffId: firstStaff(initialService),
    start: '',
    name: '',
    email: '',
    phone: '',
    notes: '',
    notifyCustomer: true,
  });
  const [pending, startTransition] = useTransition();
  const offering = offeringFor(values.serviceId);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const checked = validate(adminBookingSchema, values);
    if (!checked.ok) return setErrors(checked.errors);
    startTransition(async () => {
      const result = await createBookingAction(values);
      // Success redirects to the booking.
      if (!result.ok) setErrors(result.errors ?? { start: result.error });
    });
  };

  if (!services.length) return <Alert tone="info" title="Add a service first, under Services." />;
  return (
    <form onSubmit={submit} noValidate>
      <Stack gap={6}>
        {Object.keys(errors).length > 0 && <Alert tone="danger">Fix the highlighted fields, then save again.</Alert>}
        <Card title="Appointment" headingLevel={2}>
          <Stack gap={4}>
            <Field label="Service" error={errors.serviceId}>
              <NativeSelect
                name="serviceId"
                value={values.serviceId}
                options={services.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(e) => set({ serviceId: e.target.value, staffId: firstStaff(e.target.value), start: '' })}
              />
            </Field>
            <Field
              label="With"
              error={errors.staffId}
              hint={
                !offering.length
                  ? 'Nobody offers this service yet: choose it under Staff.'
                  : values.staffId === ANYONE
                    ? 'Shows every time someone is free. The booking goes to the first person free then.'
                    : undefined
              }
            >
              <NativeSelect
                name="staffId"
                value={values.staffId}
                options={[...(offering.length > 1 ? [{ value: ANYONE, label: 'Any service provider' }] : []), ...offering.map((s) => ({ value: s.id, label: s.name }))]}
                onChange={(e) => set({ staffId: e.target.value, start: '' })}
              />
            </Field>
            {offering.length > 0 && (
              <SlotChooser serviceId={values.serviceId} staffId={values.staffId} value={values.start} onChange={(start) => set({ start })} error={errors.start} />
            )}
          </Stack>
        </Card>
        <Card title="Customer" headingLevel={2}>
          <Stack gap={4}>
            <Field label="Name" error={errors.name} required>
              <Input {...field('name')} autoComplete="off" {...inputProps.name} />
            </Field>
            <Field label="Email" error={errors.email} required>
              <Input {...field('email')} autoComplete="off" {...inputProps.email} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <Input {...field('phone')} autoComplete="off" {...inputProps.phone} />
            </Field>
            <Field label="Notes" error={errors.notes}>
              <Textarea {...field('notes')} rows={2} {...inputProps.longText} />
            </Field>
            <Checkbox
              label="Email the customer a confirmation"
              description="With their link to reschedule or cancel."
              checked={values.notifyCustomer}
              onChange={(e) => set({ notifyCustomer: e.target.checked })}
            />
          </Stack>
        </Card>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? 'Booking…' : 'Add booking'}
          </Button>
        </div>
      </Stack>
    </form>
  );
}
