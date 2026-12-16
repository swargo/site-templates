'use server';

import type { TimeSlot } from '@swargo/design-system';
import { bookingRange, slotsFor } from '@/lib/availability';
import { getService } from '@/lib/services';
import { bookings } from '@/lib/store';
import { addMinutes } from '@/lib/time';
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
  | { status: 'error'; message: string; fieldErrors?: Partial<Record<'name' | 'email', string>> }
  | { status: 'booked'; booking: Booking };

export async function createBooking(_prev: BookingState, form: FormData): Promise<BookingState> {
  const service = getService(String(form.get('serviceId')));
  const start = String(form.get('start') ?? '');
  const name = String(form.get('name') ?? '').trim();
  const email = String(form.get('email') ?? '').trim();
  const phone = String(form.get('phone') ?? '').trim() || undefined;
  const notes = String(form.get('notes') ?? '').trim() || undefined;

  const fieldErrors: Partial<Record<'name' | 'email', string>> = {};
  if (!name) fieldErrors.name = 'Enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'Enter an email address like name@example.com.';
  if (Object.keys(fieldErrors).length) return { status: 'error', message: 'Check the highlighted fields.', fieldErrors };
  if (!service) return { status: 'error', message: 'Choose a service.' };

  // Re-check the slot on the server: it may have been taken since the page loaded.
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: schedule.timeZone }).format(new Date(start));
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
