'use server';

import { bookingCalendar, cancelBooking, getBooking, getTimeSlots, readManageToken, rescheduleBooking, sendBookingEmails } from '@site-templates/booking';
import { siteOrigin } from '@site-templates/site-kit/request';
import { after } from 'next/server';

/*
 * Every action here takes the link's token, not a booking id: the signature is what proves
 * the visitor is the customer. Changes return an error message, or nothing when they worked.
 */

async function bookingFor(token: string) {
  const id = readManageToken(token);
  return id ? getBooking(id) : undefined;
}

/** Open times on a date with the same person, counting this booking's own time as free. */
export async function rescheduleSlots(token: string, date: string) {
  const booking = await bookingFor(token);
  if (!booking) return [];
  return getTimeSlots(booking.serviceId, date, { staffId: booking.staffId, ignoreBookingId: booking.id });
}

export async function rescheduleCalendar(token: string) {
  const booking = await bookingFor(token);
  return booking ? bookingCalendar(booking.serviceId, booking.staffId) : undefined;
}

const INVALID = 'This link isn’t valid.';

export async function reschedule(token: string, start: string): Promise<string | void> {
  const id = readManageToken(token);
  if (!id) return INVALID;
  const result = await rescheduleBooking(id, { start }, 'customer');
  if (!result.ok) return result.error;
  const origin = await siteOrigin();
  after(() => sendBookingEmails('rescheduled', id, { origin, previousStart: result.previousStart }));
}

export async function cancel(token: string): Promise<string | void> {
  const id = readManageToken(token);
  if (!id) return INVALID;
  const result = await cancelBooking(id, 'customer');
  if (!result.ok) return result.error;
  const origin = await siteOrigin();
  after(() => sendBookingEmails('cancelled', id, { origin }));
}
