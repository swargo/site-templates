'use server';

import { validate, type FieldErrors } from '@site-templates/shared/validation';
import type { TimeSlot } from '@swargo/design-system';
import { bookingRange, slotsFor } from '@/lib/availability';
import { bookingDetailsSchema } from '@/lib/booking-schema';
import { getService } from '@/lib/services';
import { bookings } from '@/lib/store';
import { addMinutes, dateIn } from '@/lib/time';
import type { Booking } from '@/lib/types';
import { schedule } from '@/schedule.config';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function getSlots(serviceId: string, date: string): Promise<TimeSlot[]> {
  const service = getService(serviceId);
  const { min, max } = bookingRange();
  if (!service || !DATE.test(date) || date < min || date > max) return [];
  return slotsFor(date, service, await bookings.list());
}

export type BookingState =
  | { status: 'idle' }
  | { status: 'error'; message: string; fieldErrors?: FieldErrors<typeof bookingDetailsSchema> }
  | { status: 'booked'; booking: Booking };

export async function createBooking(_prev: BookingState, form: FormData): Promise<BookingState> {
  const service = getService(String(form.get('serviceId')));
  const start = String(form.get('start') ?? '');
  const details = validate(bookingDetailsSchema, form);
  if (!details.ok) return { status: 'error', message: 'Check the highlighted fields.', fieldErrors: details.errors };
  const { name, email, phone, notes } = details.data;
  if (!service) return { status: 'error', message: 'Choose a service.' };

  // Re-check the slot on the server: it may have been taken since the page loaded.
  const date = dateIn(new Date(start), schedule.timeZone);
  const slot = (await getSlots(service.id, date)).find((s) => s.value === start);
  if (!slot || slot.disabled) {
    return { status: 'error', message: 'That time was just taken. Please pick another.' };
  }

  const booking = await bookings.create({
    serviceId: service.id,
    start,
    end: addMinutes(start, service.durationMinutes),
    client: { name, email, phone },
    notes,
  });
  // Hook point: send confirmation emails / calendar invites here.
  return { status: 'booked', booking };
}
