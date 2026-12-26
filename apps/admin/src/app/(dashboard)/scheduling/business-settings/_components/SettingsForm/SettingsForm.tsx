'use client';

import { settingsSchema, type SettingsInput } from '@site-templates/booking/schema';
import { inputProps, validate } from '@site-templates/shared/validation';
import { Alert, Button, Card, Field, Input, NativeSelect, Stack, toast } from '@swargo/design-system';
import { useTransition } from 'react';
import { useFormState } from '@/hooks/useFormState';
import { saveSettingsAction } from '../../../actions';

/** The business settings: its time zone and where booking notices also go. The booking rules are each staff member's. */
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
        <Card>
          <Stack gap={4}>
            <Field label="Time zone" hint="Where the business is. Everyone’s hours and booking times are in this zone." error={errors.timeZone}>
              <NativeSelect name="timeZone" value={values.timeZone} options={timeZones.map((z) => ({ value: z, label: z.replaceAll('_', ' ') }))} onChange={(e) => set({ timeZone: e.target.value })} />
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
