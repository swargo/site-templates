'use client';

import { SLOT_INTERVALS, settingsSchema, type SettingsInput } from '@site-templates/booking/schema';
import { inputProps, validate } from '@site-templates/shared/validation';
import { Alert, Button, Card, Field, Input, NativeSelect, Stack, Switch, toast } from '@swargo/design-system';
import { useTransition } from 'react';
import { useFormState } from '@/hooks/useFormState';
import { saveSettingsAction } from '../../../actions';

/** Booking rules: time zone, start times, notice, flexible scheduling, cancellations, notices. */
export function SettingsForm({ initial, timeZones }: { initial: SettingsInput; timeZones: string[] }) {
  const { values, set, errors, setErrors, field } = useFormState(initial);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const checked = validate(settingsSchema, values);
    if (!checked.ok) return setErrors(checked.errors);
    startTransition(async () => {
      const result = await saveSettingsAction(values);
      if (!result.ok) return setErrors(result.errors);
      toast({ title: 'Settings saved', tone: 'success' });
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap={6}>
        {Object.keys(errors).length > 0 && <Alert tone="danger">Fix the highlighted fields, then save again.</Alert>}
        <Card title="Times" headingLevel={2}>
          <Stack gap={4}>
            <Field label="Time zone" hint="Where the business is. Hours and booking times are in this zone." error={errors.timeZone}>
              <NativeSelect name="timeZone" value={values.timeZone} options={timeZones.map((z) => ({ value: z, label: z.replaceAll('_', ' ') }))} onChange={(e) => set({ timeZone: e.target.value })} />
            </Field>
            <Field label="Start times every" hint="How far apart the times customers can pick are." error={errors.slotInterval}>
              <NativeSelect name="slotInterval" value={values.slotInterval} options={SLOT_INTERVALS.map((n) => ({ value: String(n), label: `${n} minutes` }))} onChange={(e) => set({ slotInterval: e.target.value })} />
            </Field>
            <Field label="Book up to" hint="Days ahead." error={errors.bookingWindowDays}>
              <Input {...field('bookingWindowDays')} inputMode="numeric" />
            </Field>
            <Field label="Minimum notice" hint="Hours. Customers can’t book sooner than this." error={errors.minNoticeHours}>
              <Input {...field('minNoticeHours')} inputMode="numeric" />
            </Field>
          </Stack>
        </Card>
        <Card title="Flexible scheduling" description="Keeps each person’s day packed instead of scattered with gaps." headingLevel={2}>
          <Stack gap={4}>
            <Switch
              label="Use flexible scheduling"
              description="A day with no bookings is open. Once it has one, only times right before or after existing bookings are offered."
              checked={values.flexible}
              onChange={(e) => set({ flexible: e.target.checked })}
            />
            {values.flexible && (
              <Field label="Gap allowed between appointments" hint="Minutes. 0 means back to back only." error={errors.flexibleGapMinutes}>
                <Input {...field('flexibleGapMinutes')} inputMode="numeric" />
              </Field>
            )}
          </Stack>
        </Card>
        <Card title="Changes and notices" headingLevel={2}>
          <Stack gap={4}>
            <Field label="Customers can change or cancel until" hint="Hours before the appointment, using the link in their email. 0 allows it until it starts." error={errors.cancelCutoffHours}>
              <Input {...field('cancelCutoffHours')} inputMode="numeric" />
            </Field>
            <Field label="Send booking notices to" hint="Optional. Every new booking, change and cancellation, besides the staff member’s own email." error={errors.notifyEmail}>
              <Input {...field('notifyEmail')} {...inputProps.email} />
            </Field>
          </Stack>
        </Card>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </Stack>
    </form>
  );
}
