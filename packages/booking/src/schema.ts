import { field, optional, requiredText, wholeNumber, z } from '@site-templates/shared/validation';
import { toMinutes } from './time';

/*
 * Form rules for booking: the customer's details and the admin's services, staff, time off
 * and settings. No server code, so the browser checks with exactly what the server checks.
 */

/** Text lengths, shared with the inputs (maxLength). */
export const LIMITS = { name: 80, description: 500, bio: 600, note: 200 };
/** The longest a service can be, in minutes. Queries rely on it to bound booking searches. */
export const MAX_DURATION_MINUTES = 12 * 60;
/** The start-time spacings the admin can choose, in minutes. */
export const SLOT_INTERVALS = [10, 15, 20, 30, 45, 60] as const;

const uuid = z.uuid();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, 'Enter a time like 09:00.');
/** A datetime-local value ("2026-12-18T09:30"), read as the business's wall-clock time. */
const localDateTime = (message: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, message);
const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone.includes('/') || zone === 'UTC';
  } catch {
    return false;
  }
};

// ── Customers ────────────────────────────────────────────────────────────────────

/** The booking page's "Your details" step. */
export const bookingDetailsSchema = z.object({
  name: field.name,
  email: field.email,
  phone: optional(field.phone),
  notes: optional(field.longText),
});
export type BookingDetails = z.output<typeof bookingDetailsSchema>;

// ── Admin ────────────────────────────────────────────────────────────────────────

export const serviceSchema = z.object({
  name: requiredText('Enter a name.', LIMITS.name),
  description: z.string().trim().max(LIMITS.description, `Use ${LIMITS.description} characters or fewer.`),
  durationMinutes: wholeNumber({ min: 5, max: MAX_DURATION_MINUTES, message: 'Enter the length in minutes, like 60.' }),
  price: field.price,
  active: z.boolean(),
  /** Who offers it. */
  staffIds: z.array(uuid),
});
export type ServiceInput = { name: string; description: string; durationMinutes: string; price: string; active: boolean; staffIds: string[] };

/** One stretch of working hours on a weekday (a day with a break has two). */
const hoursRow = z
  .object({ weekday: z.number().int().min(0).max(6), start: time, end: time })
  .refine((h) => toMinutes(h.start) < toMinutes(h.end), { message: 'End after it starts.', path: ['end'] });

export const staffSchema = z
  .object({
    name: requiredText('Enter a name.', LIMITS.name),
    bio: z.string().trim().max(LIMITS.bio, `Use ${LIMITS.bio} characters or fewer.`),
    email: optional(field.email),
    photoMediaId: optional(uuid),
    userId: optional(z.string()),
    active: z.boolean(),
    serviceIds: z.array(uuid),
    hours: z.array(hoursRow),
  })
  .superRefine((s, ctx) => {
    // Stretches on one day can't overlap.
    s.hours.forEach((h, i) => {
      const clash = s.hours.findIndex((o, j) => j < i && o.weekday === h.weekday && toMinutes(o.start) < toMinutes(h.end) && toMinutes(h.start) < toMinutes(o.end));
      if (clash >= 0) ctx.addIssue({ code: 'custom', path: ['hours', i, 'start'], message: 'Overlaps other hours that day.' });
    });
  });
export type StaffHoursInput = { weekday: number; start: string; end: string };
export type StaffInput = {
  name: string;
  bio: string;
  email?: string;
  photoMediaId?: string;
  userId?: string;
  active: boolean;
  serviceIds: string[];
  hours: StaffHoursInput[];
};

export const timeOffSchema = z
  .object({
    from: localDateTime('Enter when it starts.'),
    to: localDateTime('Enter when it ends.'),
    note: z.string().trim().max(LIMITS.note, `Use ${LIMITS.note} characters or fewer.`),
  })
  .refine((t) => t.from < t.to, { message: 'End after it starts.', path: ['to'] });
export type TimeOffInput = { from: string; to: string; note: string };

export const settingsSchema = z.object({
  timeZone: z.string().refine(isTimeZone, 'Choose a time zone.'),
  slotInterval: z.coerce.number().pipe(z.union(SLOT_INTERVALS.map((n) => z.literal(n)))),
  bookingWindowDays: wholeNumber({ min: 1, max: 730, message: 'Enter a number of days, like 60.' }),
  minNoticeHours: wholeNumber({ min: 0, max: 24 * 60, message: 'Enter a number of hours, like 12.' }),
  flexible: z.boolean(),
  flexibleGapMinutes: wholeNumber({ min: 0, max: 8 * 60, message: 'Enter a number of minutes, like 30.' }),
  cancelCutoffHours: wholeNumber({ min: 0, max: 24 * 60, message: 'Enter a number of hours, like 24.' }),
  notifyEmail: optional(field.email),
});
export type SettingsInput = {
  timeZone: string;
  slotInterval: string;
  bookingWindowDays: string;
  minNoticeHours: string;
  flexible: boolean;
  flexibleGapMinutes: string;
  cancelCutoffHours: string;
  notifyEmail?: string;
};

/** A booking made in the admin (a phone call, a walk-in). */
export const adminBookingSchema = bookingDetailsSchema.extend({
  serviceId: uuid,
  staffId: uuid,
  start: z.iso.datetime({ offset: true }),
  /** Email the customer a confirmation. */
  notifyCustomer: z.boolean(),
});
