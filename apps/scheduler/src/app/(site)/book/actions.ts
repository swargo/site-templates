'use server';

import {
  bookingCalendar,
  createBooking,
  calendarPath,
  getBooking,
  getSettings,
  getTimeSlots,
  listStaffFor,
  managePath,
  sendBookingEmails,
  type PublicStaff,
  type TimeSlot,
} from '@site-templates/booking';
import { formatWhen } from '@site-templates/booking/format';
import { bookingDetailsSchema } from '@site-templates/booking/schema';
import { hitLimit, type Limit } from '@site-templates/db/rate-limit';
import { clientIp, siteOrigin } from '@site-templates/site-kit/request';
import { isUuid, typedValues, validate, type FieldErrors } from '@site-templates/shared/validation';
import { after } from 'next/server';

/** Who offers a service. */
export async function staffFor(serviceId: string): Promise<PublicStaff[]> {
  return isUuid(serviceId) ? listStaffFor(serviceId) : [];
}

/** The calendar's limits for a service (and staff member, if one was chosen). */
export async function calendarFor(serviceId: string, staffId?: string) {
  if (!isUuid(serviceId) || (staffId && !isUuid(staffId))) return undefined;
  return bookingCalendar(serviceId, staffId || undefined);
}

/** Open times on a date. No staffId: anyone's. */
export async function slotsFor(serviceId: string, staffId: string | undefined, date: string): Promise<TimeSlot[]> {
  if (!isUuid(serviceId) || (staffId && !isUuid(staffId))) return [];
  return getTimeSlots(serviceId, date, { staffId: staffId || undefined });
}

export type BookingState =
  | { status: 'idle' }
  | { status: 'error'; message: string; fieldErrors?: FieldErrors<typeof bookingDetailsSchema>; typed: Typed }
  | { status: 'booked'; service: string; staff: string; when: string; email: string; manageHref: string; calendarHref: string };

/** What the customer typed, sent back with an error so the form keeps it. */
const TYPED = ['name', 'email', 'phone', 'notes'] as const;
type Typed = Record<(typeof TYPED)[number], string>;

/*
 * Each booking emails the address typed in, from the business's own domain, so the form is
 * limited: per IP address, and per email so one person's inbox can't be flooded. Generous
 * for real customers (a family booking several appointments), not for scripts.
 */
const PER_IP: Limit = { name: 'booking-ip', max: 10, windowSeconds: 60 * 60 };
const PER_EMAIL: Limit = { name: 'booking-email', max: 5, windowSeconds: 24 * 60 * 60 };
const TOO_MANY = 'Too many bookings from here. Please try again later, or contact us.';

export async function book(_prev: BookingState, form: FormData): Promise<BookingState> {
  const typed = typedValues(form, TYPED);
  const serviceId = String(form.get('serviceId') ?? '');
  const staffId = String(form.get('staffId') ?? '');
  const start = String(form.get('start') ?? '');
  const details = validate(bookingDetailsSchema, form);
  if (!details.ok) return { status: 'error', message: 'Check the highlighted fields.', fieldErrors: details.errors, typed };
  if (!isUuid(serviceId) || (staffId && !isUuid(staffId)) || Number.isNaN(Date.parse(start))) return { status: 'error', message: 'Choose a service and a time.', typed };
  // The hidden trap field: only bots fill it in.
  if (form.get('website')) return { status: 'error', message: 'Something went wrong. Please try again.', typed };
  const [byIp, byEmail] = await Promise.all([hitLimit(PER_IP, await clientIp()), hitLimit(PER_EMAIL, details.data.email)]);
  if (byIp.limited || byEmail.limited) return { status: 'error', message: TOO_MANY, typed };

  const result = await createBooking({ serviceId, staffId: staffId || undefined, start, details: details.data, source: 'online' });
  if (!result.ok) return { status: 'error', message: result.error, typed };

  const origin = await siteOrigin();
  // Sent after the response, so the customer isn't kept waiting on the email service.
  after(() => sendBookingEmails('booked', result.id, { origin }));
  const [booking, settings] = await Promise.all([getBooking(result.id), getSettings()]);
  return {
    status: 'booked',
    service: booking!.service.name,
    staff: booking!.staff.name,
    when: formatWhen(booking!.startsAt, settings.timeZone),
    email: booking!.customerEmail,
    manageHref: managePath(result.id),
    calendarHref: calendarPath(result.id),
  };
}
