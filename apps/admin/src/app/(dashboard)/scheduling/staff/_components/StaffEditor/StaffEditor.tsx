'use client';

import { zoneLabel } from '@site-templates/booking/format';
import { LIMITS, staffSchema, type StaffInput } from '@site-templates/booking/schema';
import { inputProps, validate } from '@site-templates/shared/validation';
import { Alert, Avatar, Button, Card, Field, Input, NativeSelect, SidebarLayout, Stack, Switch, Text, Textarea, toast } from '@swargo/design-system';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CheckboxGroup } from '@/components/CheckboxGroup';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PhotoChoice } from '@/components/PhotoChoice';
import type { LibraryImage } from '@/components/PhotoPicker';
import { useFormState } from '@/hooks/useFormState';
import { deleteStaffAction, saveStaffAction } from '../../../actions';
import { HoursEditor } from '../HoursEditor';

interface Props {
  id?: string;
  initial: StaffInput;
  photo?: LibraryImage;
  services: { id: string; name: string }[];
  /** Logins to link; left out for staff, who can't change the link. */
  users?: { id: string; name: string; email: string }[];
  /** Staff editing their own profile: services, taking bookings and deleting are left to whoever runs the team. */
  ownProfile?: boolean;
  timeZone: string;
}

/** A staff member: details, photo, services, weekly hours, and whether they take bookings. */
export function StaffEditor({ id, initial, photo: initialPhoto, services, users, ownProfile, timeZone }: Props) {
  const router = useRouter();
  const { values, set, errors, setErrors, field } = useFormState(initial);
  const [photo, setPhoto] = useState(initialPhoto);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const checked = validate(staffSchema, values);
      if (!checked.ok) return setErrors(checked.errors);
      const result = await saveStaffAction(values, id);
      if (!result.ok) return setErrors(result.errors);
      toast({ title: id ? 'Saved' : 'Staff member added', tone: 'success' });
      // A new staff member goes back to the list, where they now show; edits stay open.
      if (id) router.refresh();
      else router.push('/scheduling/staff');
    });

  const sidebar = (
    <Stack gap={6}>
      <Card title="Bookings" headingLevel={2}>
        <Switch
          label="Takes bookings"
          description="Off: they don’t show on the booking page, and their times aren’t offered."
          checked={values.active}
          disabled={ownProfile}
          onChange={(e) => set({ active: e.target.checked })}
        />
      </Card>
      <Card title="Photo" description="Shown when customers choose who to book with." headingLevel={2}>
        <Stack direction="row" gap={3} align="center" wrap>
          <Avatar name={values.name || 'Staff'} src={photo?.url} size={48} />
          <PhotoChoice
            photo={photo}
            onChange={(picked) => {
              setPhoto(picked);
              set({ photoMediaId: picked?.id ?? '' });
            }}
          />
        </Stack>
      </Card>
      <Card title="Services" headingLevel={2}>
        {ownProfile ? (
          <Text>{services.filter((s) => values.serviceIds.includes(s.id)).map((s) => s.name).join(', ') || 'None yet: ask an admin.'}</Text>
        ) : (
          <CheckboxGroup
            legend="Offers"
            options={services.map((s) => ({ value: s.id, label: s.name }))}
            value={values.serviceIds}
            onChange={(serviceIds) => set({ serviceIds })}
            empty="Add services first, under Services."
          />
        )}
      </Card>
    </Stack>
  );

  return (
    <Stack gap={6}>
      {Object.keys(errors).length > 0 && <Alert tone="danger">Fix the highlighted fields, then save again.</Alert>}
      <SidebarLayout side="end" sidebarLabel="Staff settings" sidebar={sidebar}>
        <Stack gap={6}>
          <Field label="Name" error={errors.name} required>
            <Input {...field('name')} maxLength={LIMITS.name} />
          </Field>
          <Field label="Bio" hint="Optional. Shown when customers choose who to book with." error={errors.bio}>
            <Textarea {...field('bio')} rows={2} autoGrow maxLength={LIMITS.bio} />
          </Field>
          <Field label="Email" hint="Optional. Their new bookings and cancellations are emailed here." error={errors.email}>
            <Input {...field('email')} {...inputProps.email} />
          </Field>
          {users && (
            <Field label="Admin login" hint="Optional. Bookings they add start with them. Staff linked here work with their own bookings and hours only." error={errors.userId}>
              <NativeSelect
                name="userId"
                value={values.userId ?? ''}
                options={[{ value: '', label: 'None' }, ...users.map((u) => ({ value: u.id, label: `${u.name} (${u.email})` }))]}
                onChange={(e) => set({ userId: e.target.value })}
              />
            </Field>
          )}
          <Card title="Hours" description={`When they can be booked each week, in ${zoneLabel(timeZone)} time. Add a second stretch for a break.`} headingLevel={2}>
            <HoursEditor
              hours={values.hours}
              errors={errors}
              onChange={(hours) => {
                set({ hours });
                // Editing hours clears their errors (they're keyed by row, which can shift).
                setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => !key.startsWith('hours'))));
              }}
            />
          </Card>
          <Stack direction="row" gap={3} justify="between" wrap>
            <Button disabled={pending} onClick={save}>
              {pending ? 'Saving…' : id ? 'Save changes' : 'Add staff member'}
            </Button>
            {id && !ownProfile && (
              <ConfirmDialog
                title={`Delete ${initial.name}?`}
                description="People with bookings can’t be deleted: turn off “Takes bookings” instead."
                confirmLabel="Delete"
                trigger={<Button variant="danger">Delete</Button>}
                onConfirm={() => deleteStaffAction(id)}
              />
            )}
          </Stack>
        </Stack>
      </SidebarLayout>
    </Stack>
  );
}
