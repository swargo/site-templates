'use client';

import {
  Alert,
  Button,
  Calendar,
  Card,
  Field,
  Heading,
  Input,
  RadioGroup,
  Stack,
  Stepper,
  Text,
  Textarea,
  TimeSlotPicker,
  type TimeSlot,
} from '@swargo/design-system';
import { inputProps } from '@site-templates/shared/validation';
import { useFormValidation } from '@site-templates/shared/validation/react';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { bookingDetailsSchema } from '@/lib/booking-schema';
import { formatDateTime, formatPrice } from '@/lib/format';
import { weekday } from '@/lib/time';
import type { Service } from '@/lib/types';
import { createBooking, getSlots, type BookingState } from './actions';

const STEPS = [{ label: 'Service' }, { label: 'Date & time' }, { label: 'Your details' }, { label: 'Confirmed' }];

interface BookingFlowProps {
  services: Service[];
  initialServiceId?: string;
  minDate: string;
  maxDate: string;
  openWeekdays: number[];
  timeZone: string;
}

export function BookingFlow({ services, initialServiceId, minDate, maxDate, openWeekdays, timeZone }: BookingFlowProps) {
  const [step, setStep] = useState(initialServiceId ? 1 : 0);
  const [serviceId, setServiceId] = useState(initialServiceId ?? services[0]?.id ?? '');
  const [date, setDate] = useState<string | null>(null);
  const [start, setStart] = useState('');
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, startLoading] = useTransition();
  const [state, submit, submitting] = useActionState<BookingState, FormData>(createBooking, { status: 'idle' });

  const service = services.find((s) => s.id === serviceId);

  // Load the times for the chosen date.
  useEffect(() => {
    if (!date) return;
    startLoading(async () => {
      setSlots(await getSlots(serviceId, date));
    });
  }, [date, serviceId]);

  const current = state.status === 'booked' ? 3 : step;
  const { errors, formProps } = useFormValidation(bookingDetailsSchema, {
    serverErrors: state.status === 'error' ? state.fieldErrors : undefined,
    format: ['phone'],
  });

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
              description: `${s.durationMinutes} min · ${formatPrice(s.price)} · ${s.description}`,
            }))}
          />
          <div>
            <Button onClick={() => setStep(1)} disabled={!service}>
              Continue
            </Button>
          </div>
        </Stack>
      )}

      {current === 1 && service && (
        <Stack gap={6}>
          <Text tone="muted">
            {service.name} ({service.durationMinutes} min). Times are shown in {timeZone.replace('_', ' ')} time.
          </Text>
          <Calendar
            value={date}
            onChange={(d) => {
              setDate(d);
              setStart('');
            }}
            today={minDate}
            defaultMonth={minDate.slice(0, 7)}
            min={minDate}
            max={maxDate}
            isDateDisabled={(d) => !openWeekdays.includes(weekday(d))}
          />
          {date && (
            <TimeSlotPicker
              legend="Choose a time"
              name="start"
              slots={loadingSlots ? [] : slots}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              timeZone={timeZone}
              emptyMessage={loadingSlots ? 'Loading times…' : 'No times left on this day. Try another date.'}
            />
          )}
          <Stack direction="row" gap={3} wrap>
            <Button variant="secondary" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button onClick={() => setStep(2)} disabled={!start}>
              Continue
            </Button>
          </Stack>
        </Stack>
      )}

      {current === 2 && service && (
        <form action={submit} {...formProps}>
          <Stack gap={6}>
            <Text>
              <strong>{service.name}</strong>, {formatDateTime(start)}
            </Text>
            {state.status === 'error' && <Alert tone="danger" title={state.message} />}
            <input type="hidden" name="serviceId" value={service.id} />
            <input type="hidden" name="start" value={start} />
            <Field label="Name" required error={errors.name}>
              <Input name="name" autoComplete="name" {...inputProps.name} />
            </Field>
            <Field label="Email" required error={errors.email}>
              <Input name="email" autoComplete="email" {...inputProps.email} />
            </Field>
            <Field label="Phone" hint="Optional, in case we need to reach you." error={errors.phone}>
              <Input name="phone" autoComplete="tel" {...inputProps.phone} />
            </Field>
            <Field label="Anything we should know?" error={errors.notes}>
              <Textarea name="notes" rows={3} autoGrow {...inputProps.longText} />
            </Field>
            <Stack direction="row" gap={3} wrap>
              <Button type="button" variant="secondary" onClick={() => setStep(1)}>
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
              {services.find((s) => s.id === state.booking.serviceId)?.name}, {formatDateTime(state.booking.start)}.
            </Text>
            <Text tone="muted">We’ll be in touch at {state.booking.client.email}.</Text>
          </Stack>
        </Card>
      )}
    </Stack>
  );
}
