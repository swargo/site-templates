'use client';

import type { PublicService, PublicStaff } from '@site-templates/booking';
import { formatDuration, formatPrice, formatWhen, zoneLabel } from '@site-templates/booking/format';
import { bookingDetailsSchema } from '@site-templates/booking/schema';
import { SlotPicker } from '@site-templates/booking/slot-picker';
import { TextLink } from '@site-templates/site-kit/links';
import { inputProps } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Field,
  Heading,
  Input,
  RadioGroup,
  Stack,
  Stepper,
  Text,
  Textarea,
} from '@swargo/design-system';
import { useActionState, useState, useTransition } from 'react';
import { book, calendarFor, slotsFor, staffFor, type BookingState } from '../../actions';
import { basePath } from '@/base-path';
import styles from './BookingFlow.module.css';

const STEPS = [{ label: 'Service' }, { label: 'Who' }, { label: 'Date & time' }, { label: 'Your details' }, { label: 'Confirmed' }];
type CalendarInfo = NonNullable<Awaited<ReturnType<typeof calendarFor>>>;

interface BookingFlowProps {
  services: PublicService[];
  initialServiceId?: string;
}

/** Service → who → date and time → details → confirmed. "Who" is skipped when one person offers the service. */
export function BookingFlow({ services, initialServiceId }: BookingFlowProps) {
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState(initialServiceId ?? services[0]?.id ?? '');
  const [staff, setStaff] = useState<PublicStaff[]>([]);
  /** '' = anyone available. */
  const [staffId, setStaffId] = useState('');
  const [calendar, setCalendar] = useState<CalendarInfo>();
  const [start, setStart] = useState('');
  const [loading, startLoading] = useTransition();
  const [state, submit, submitting] = useActionState<BookingState, FormData>(book, { status: 'idle' });

  const service = services.find((s) => s.id === serviceId);
  const person = staff.find((s) => s.id === staffId);
  const timeZone = calendar?.timeZone ?? 'UTC';

  /** On to the calendar, for the chosen person ('' = anyone). */
  const toDates = async (forStaffId: string) => {
    setCalendar(await calendarFor(serviceId, forStaffId));
    setStart('');
    setStep(2);
  };

  /** After choosing a service: ask who, unless only one person offers it. */
  const afterService = () =>
    startLoading(async () => {
      const team = await staffFor(serviceId);
      setStaff(team);
      if (team.length === 1) {
        setStaffId(team[0]!.id);
        await toDates(team[0]!.id);
      } else {
        setStaffId('');
        setStep(1);
      }
    });

  const current = state.status === 'booked' ? 4 : step;
  const typed = state.status === 'error' ? state.typed : undefined;
  const { errors, formProps } = useFormValidation(bookingDetailsSchema, {
    serverErrors: state.status === 'error' ? state.fieldErrors : undefined,
    format: ['phone'],
  });

  if (!services.length) {
    return (
      <Alert tone="info" title="Booking isn’t open yet">
        Please check back soon.
      </Alert>
    );
  }

  return (
    <Stack gap={8}>
      <Stepper steps={STEPS} current={current} label="Booking progress" />

      {current === 0 && (
        <Stack gap={6}>
          <RadioGroup
            legend="Choose a service"
            name="service"
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            options={services.map((s) => ({
              value: s.id,
              label: s.name,
              description: [formatDuration(s.durationMinutes), formatPrice(s.price), s.description].filter(Boolean).join(' · '),
            }))}
          />
          <div>
            <Button onClick={afterService} disabled={!service || loading}>
              {loading ? 'Loading…' : 'Continue'}
            </Button>
          </div>
        </Stack>
      )}

      {current === 1 && (
        <Stack gap={6}>
          <RadioGroup
            legend="Who would you like to see?"
            name="staff"
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
            options={[
              { value: '', label: 'Anyone available', description: 'The most times to choose from.' },
              ...staff.map((s) => ({
                value: s.id,
                label: (
                  <span className={styles.person}>
                    {/* The name is right beside it: the avatar is decoration here. */}
                    <Avatar name={s.name} src={s.photo?.url} size={24} aria-hidden />
                    {s.name}
                  </span>
                ),
                description: s.bio || undefined,
              })),
            ]}
          />
          <Stack direction="row" gap={3} wrap>
            <Button variant="secondary" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button onClick={() => startLoading(() => toDates(staffId))} disabled={loading}>
              {loading ? 'Loading…' : 'Continue'}
            </Button>
          </Stack>
        </Stack>
      )}

      {current === 2 && service && calendar && (
        <Stack gap={6}>
          <Text tone="muted">
            {service.name} ({formatDuration(service.durationMinutes)}){person ? ` with ${person.name}` : ''}. Times are in {zoneLabel(timeZone)} time.
          </Text>
          <SlotPicker
            calendar={calendar}
            loadSlots={(date) => slotsFor(serviceId, staffId, date)}
            value={start}
            onChange={setStart}
            emptyMessage="No times left on this day. Try another date."
          />
          <Stack direction="row" gap={3} wrap>
            <Button variant="secondary" onClick={() => setStep(staff.length > 1 ? 1 : 0)}>
              Back
            </Button>
            <Button onClick={() => setStep(3)} disabled={!start}>
              Continue
            </Button>
          </Stack>
        </Stack>
      )}

      {current === 3 && service && (
        <form action={submit} {...formProps}>
          {/* A trap for spam bots, which fill in every field: hidden from people and screen readers. */}
          <div className="ds-visually-hidden" aria-hidden="true">
            <label>
              Leave this empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <Stack gap={6}>
            <Text>
              <strong>{service.name}</strong>
              {person ? ` with ${person.name}` : ''}, {formatWhen(start, timeZone)}
            </Text>
            {state.status === 'error' && <Alert tone="danger" title={state.message} />}
            <input type="hidden" name="serviceId" value={service.id} />
            <input type="hidden" name="staffId" value={staffId} />
            <input type="hidden" name="start" value={start} />
            <Field label="Name" required error={errors.name}>
              <Input name="name" autoComplete="name" defaultValue={typed?.name} {...inputProps.name} />
            </Field>
            <Field label="Email" hint="Your confirmation goes here, with a link to change or cancel." required error={errors.email}>
              <Input name="email" autoComplete="email" defaultValue={typed?.email} {...inputProps.email} />
            </Field>
            <Field label="Phone" hint="Optional, in case we need to reach you." error={errors.phone}>
              <Input name="phone" autoComplete="tel" defaultValue={typed?.phone} {...inputProps.phone} />
            </Field>
            <Field label="Anything we should know?" error={errors.notes}>
              <Textarea name="notes" rows={3} autoGrow defaultValue={typed?.notes} {...inputProps.longText} />
            </Field>
            <Stack direction="row" gap={3} wrap>
              <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Booking…' : 'Confirm booking'}
              </Button>
            </Stack>
          </Stack>
        </form>
      )}

      {state.status === 'booked' && (
        <Card variant="filled">
          <Stack gap={3}>
            <Heading level={2} size="2xl">
              You’re booked
            </Heading>
            <Text>
              {state.service} with {state.staff}, {state.when}.
            </Text>
            <Text tone="muted">We’ve sent a confirmation to {state.email}.</Text>
            <Stack direction="row" gap={6} wrap>
              {/* A file download, so a plain link (with the base path Next's Link would add). */}
              <TextLink href={`${basePath}${state.calendarHref}`} native>
                Add to calendar
              </TextLink>
              <TextLink href={state.manageHref}>Reschedule or cancel</TextLink>
            </Stack>
          </Stack>
        </Card>
      )}
    </Stack>
  );
}
