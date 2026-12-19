'use client';

import { countryName, shipToSchema } from '@site-templates/shop/schema';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { Button, Card, Field, Input, Stack, Text, toast } from '@swargo/design-system';
import { useState, useTransition } from 'react';
import { saveShipToAction } from '../../actions';

/** The countries customers can ship to (Stripe Checkout only accepts addresses there). */
export function ShipToForm({ countries }: { countries: string[] }) {
  const [value, setValue] = useState(countries.join(', '));
  const [serverErrors, setServerErrors] = useState<Partial<Record<'countries', string>>>();
  const [pending, startTransition] = useTransition();
  const { errors, formProps, handleSubmit } = useFormValidation(shipToSchema, { serverErrors });
  const names = [...new Set(value.toUpperCase().split(/[\s,]+/).filter(Boolean))].map((c) => countryName(c)).filter(Boolean);

  const submit = handleSubmit((_, form) => {
    const data = new FormData(form);
    startTransition(async () => {
      const result = await saveShipToAction(data);
      if (!result.ok) return setServerErrors(result.errors);
      toast({ title: 'Shipping countries saved', tone: 'success' });
    });
  });

  return (
    <Card title="Where you ship" description="Checkout only accepts addresses in these countries." headingLevel={2}>
      <form {...formProps} onSubmit={submit}>
        <Stack gap={4}>
          <Field label="Country codes" hint="Two letters each, separated by commas, like US, CA." error={errors.countries} required>
            <Input name="countries" value={value} onChange={(e) => setValue(e.target.value)} autoCapitalize="characters" spellCheck={false} />
          </Field>
          {names.length > 0 && <Text tone="muted">{names.join(', ')}</Text>}
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : 'Save countries'}
            </Button>
          </div>
        </Stack>
      </form>
    </Card>
  );
}
