'use client';

import { Button, Card, Field, NativeSelect, Stack, Text, toast } from '@swargo/design-system';
import { useState, useTransition } from 'react';
import { becomeStaffAction } from '../../../actions';

const NEW = 'new';

/** For an admin who isn't a staff member: links their login to a new or unlinked staff member. */
export function BecomeStaff({ unlinked }: { unlinked: { id: string; name: string }[] }) {
  const [choice, setChoice] = useState(NEW);
  const [pending, startTransition] = useTransition();

  const setUp = () =>
    startTransition(async () => {
      const result = await becomeStaffAction(choice === NEW ? undefined : choice);
      if (!result.ok) return void toast({ title: result.error, tone: 'danger' });
      toast({ title: 'You’re set up to take bookings', description: 'Now add your hours and services.', tone: 'success' });
    });

  return (
    <Card
      title="Take bookings yourself"
      description="If you also have appointments, set yourself up as a staff member to get your own hours, booking rules and time off."
      headingLevel={2}
    >
      <Stack gap={4}>
        {unlinked.length > 0 ? (
          <Field label="You are" hint="An existing staff member with no login, or a new one with your name and email.">
            <NativeSelect
              name="staffId"
              value={choice}
              options={[{ value: NEW, label: 'A new staff member' }, ...unlinked.map((s) => ({ value: s.id, label: s.name }))]}
              onChange={(e) => setChoice(e.target.value)}
            />
          </Field>
        ) : (
          <Text tone="muted">You’ll be added as a staff member with your name and email.</Text>
        )}
        <div>
          <Button disabled={pending} onClick={setUp}>
            {pending ? 'Setting up…' : 'Set me up'}
          </Button>
        </div>
      </Stack>
    </Card>
  );
}
