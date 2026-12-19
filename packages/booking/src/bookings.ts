import { and, asc, eq, exists, getDb, gt, inArray, isExclusionViolation, lt, ne, schema, sql, type PgColumn } from '@site-templates/db';
import { cache } from 'react';
import { slotsAcross, type Range, type StaffDay } from './availability';
import { MAX_DURATION_MINUTES, type BookingDetails } from './schema';
import { addDays, dateIn, dayBounds, fromMinutes, todayIn, wallClock, weekday, zonedIso } from './time';

/*
 * Booking for customers and the admin: settings, what can be booked, open times, and
 * making, moving and cancelling bookings.
 */

const { bookingSettings, bookings, services, staff, staffHours, staffServices, timeOff, media } = schema;
const HOUR = 3_600_000;

/**
 * The earliest start a booking overlapping `from` can have: no booking is longer than the
 * longest service. A lower bound lets the start-time indexes read only around a period.
 */
export const overlapFloor = (from: Date) => new Date(from.getTime() - MAX_DURATION_MINUTES * 60_000);

export type Settings = typeof bookingSettings.$inferSelect;

/**
 * The booking settings (created with the defaults the first time). Read once per request
 * (React cache), however many functions ask.
 */
export const getSettings = cache(async (): Promise<Settings> => {
  const db = getDb();
  const [row] = await db.select().from(bookingSettings).where(eq(bookingSettings.id, 1));
  if (row) return row;
  const [created] = await db.insert(bookingSettings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(bookingSettings).where(eq(bookingSettings.id, 1)))[0]!;
});

// ── What can be booked ───────────────────────────────────────────────────────────

export interface PublicService {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  /** Cents. */
  price: number;
}

export interface PublicStaff {
  id: string;
  name: string;
  bio: string;
  photo?: { url: string; alt: string };
}

/**
 * Active staff, optionally only those offering `serviceId`, or only `staffId`. (The subquery
 * names the outer table in full: Drizzle writes a single-table query's columns without it.)
 */
const activeStaff = (serviceId?: string, staffId?: string) =>
  and(
    eq(staff.active, true),
    serviceId ? exists(getDb().select({ one: sql`1` }).from(staffServices).where(and(sql`${staffServices.staffId} = ${staff}.id`, eq(staffServices.serviceId, serviceId)))) : undefined,
    staffId ? eq(staff.id, staffId) : undefined,
  );

/** Services customers can book: active, and offered by at least one active staff member. */
export async function listServices(): Promise<PublicService[]> {
  const offered = getDb()
    .select({ one: sql`1` })
    .from(staffServices)
    .innerJoin(staff, eq(staff.id, staffServices.staffId))
    .where(and(sql`${staffServices.serviceId} = ${services}.id`, eq(staff.active, true)));
  return getDb()
    .select({ id: services.id, name: services.name, description: services.description, durationMinutes: services.durationMinutes, price: services.price })
    .from(services)
    .where(and(eq(services.active, true), exists(offered)))
    .orderBy(asc(services.position), asc(services.name));
}

/** The active staff who offer a service, in their set order. */
export async function listStaffFor(serviceId: string): Promise<PublicStaff[]> {
  const rows = await getDb()
    .select({ id: staff.id, name: staff.name, bio: staff.bio, photoUrl: media.url, photoAlt: media.alt })
    .from(staff)
    .leftJoin(media, eq(media.id, staff.photoMediaId))
    .where(activeStaff(serviceId))
    .orderBy(asc(staff.position), asc(staff.name));
  return rows.map(({ photoUrl, photoAlt, ...s }) => ({ ...s, photo: photoUrl ? { url: photoUrl, alt: photoAlt ?? '' } : undefined }));
}

/** The dates the booking calendar allows, and the weekdays anyone offering the service works. */
export async function bookingCalendar(serviceId: string, staffId?: string, now = new Date()) {
  const [settings, days] = await Promise.all([
    getSettings(),
    getDb().selectDistinct({ weekday: staffHours.weekday }).from(staffHours).innerJoin(staff, eq(staff.id, staffHours.staffId)).where(activeStaff(serviceId, staffId)),
  ]);
  const min = todayIn(settings.timeZone, now);
  return { timeZone: settings.timeZone, min, max: addDays(min, settings.bookingWindowDays), openWeekdays: days.map((d) => d.weekday) };
}

// ── Open times ───────────────────────────────────────────────────────────────────

export interface Slot {
  /** The start, as an ISO instant. */
  value: string;
  /** Who's free then, in their set order. */
  staffIds: string[];
}

interface SlotOptions {
  /** Only this staff member's times. */
  staffId?: string;
  /** When moving a booking: leave it out, so its own time counts as free. */
  ignoreBookingId?: string;
  /**
   * The business booking or moving it in the admin: any free time from now, without
   * flexible scheduling, minimum notice or the booking window.
   */
  asBusiness?: boolean;
  now?: Date;
}

/** Start times for a service on a date ('YYYY-MM-DD', business time). */
export async function getSlots(serviceId: string, date: string, options: SlotOptions = {}): Promise<Slot[]> {
  const { staffId, ignoreBookingId, asBusiness = false, now = new Date() } = options;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const db = getDb();
  const [settings, [service], team] = await Promise.all([
    getSettings(),
    db.select().from(services).where(eq(services.id, serviceId)),
    db.select({ id: staff.id }).from(staff).where(activeStaff(serviceId, staffId)).orderBy(asc(staff.position), asc(staff.name)),
  ]);
  if (!service || (!service.active && !asBusiness) || !team.length) return [];
  const tz = settings.timeZone;
  if (!asBusiness) {
    const today = todayIn(tz, now);
    if (date < today || date > addDays(today, settings.bookingWindowDays)) return [];
  }
  const ids = team.map((s) => s.id);

  const day = dayBounds(date, tz);
  const overlapping = (start: PgColumn, end: PgColumn) => and(lt(start, day.end), gt(end, day.start));
  const [hours, booked, off] = await Promise.all([
    db.select().from(staffHours).where(and(inArray(staffHours.staffId, ids), eq(staffHours.weekday, weekday(date)))),
    db
      .select({ staffId: bookings.staffId, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .where(
        and(
          inArray(bookings.staffId, ids),
          eq(bookings.status, 'confirmed'),
          overlapping(bookings.startsAt, bookings.endsAt),
          gt(bookings.startsAt, overlapFloor(day.start)),
          ignoreBookingId ? ne(bookings.id, ignoreBookingId) : undefined,
        ),
      ),
    db.select().from(timeOff).where(and(inArray(timeOff.staffId, ids), overlapping(timeOff.startsAt, timeOff.endsAt))),
  ]);

  const at = (minute: number) => (minute >= 1440 ? day.end.getTime() : new Date(zonedIso(date, fromMinutes(minute), tz)).getTime());
  const range = (r: { startsAt: Date; endsAt: Date }): Range => ({ start: r.startsAt.getTime(), end: r.endsAt.getTime() });
  const days: StaffDay[] = ids.map((id) => ({
    staffId: id,
    hours: hours.filter((h) => h.staffId === id).map((h) => ({ start: at(h.startMinute), end: at(h.endMinute) })),
    bookings: booked.filter((b) => b.staffId === id).map(range),
    timeOff: off.filter((t) => t.staffId === id).map(range),
  }));

  return slotsAcross(days, {
    durationMinutes: service.durationMinutes,
    intervalMinutes: settings.slotInterval,
    earliest: now.getTime() + (asBusiness ? 0 : settings.minNoticeHours * HOUR),
    flexible: settings.flexible && !asBusiness,
    gapMinutes: settings.flexibleGapMinutes,
  }).map((s) => ({ value: new Date(s.start).toISOString(), staffIds: s.staffIds }));
}

/** A start time for the time picker, grouped by time of day. */
export interface TimeSlot {
  value: string;
  group: 'Morning' | 'Afternoon' | 'Evening';
}

/** getSlots, as the time picker shows them: grouped into morning, afternoon and evening (business time). */
export async function getTimeSlots(serviceId: string, date: string, options: SlotOptions = {}): Promise<TimeSlot[]> {
  const [slots, { timeZone }] = await Promise.all([getSlots(serviceId, date, options), getSettings()]);
  return slots.map((s) => {
    const { minutes } = wallClock(new Date(s.value), timeZone);
    return { value: s.value, group: minutes < 12 * 60 ? 'Morning' : minutes < 17 * 60 ? 'Afternoon' : 'Evening' };
  });
}

// ── Making, moving and cancelling ───────────────────────────────────────────────

export type BookingResult = { ok: true; id: string } | { ok: false; error: string };
const TAKEN = 'That time was just taken. Please pick another.';

/**
 * Writes the booking with the first candidate the database accepts. Someone may book the
 * same time between the check and the write: the database then refuses the overlap, and
 * the next free person (if any) is tried.
 */
async function firstFree(candidates: string[], write: (staffId: string) => Promise<BookingResult>): Promise<BookingResult> {
  for (const staffId of candidates) {
    try {
      return await write(staffId);
    } catch (error) {
      if (!isExclusionViolation(error)) throw error;
    }
  }
  return { ok: false, error: TAKEN };
}

/**
 * Who could take a booking at `start`: the chosen staff member if they're free, or anyone
 * free (in their set order). Checked against the current bookings, so it's never stale.
 */
async function freeStaffAt(serviceId: string, start: string, options: SlotOptions & { timeZone: string }) {
  const slots = await getSlots(serviceId, dateIn(new Date(start), options.timeZone), options);
  const slot = slots.find((s) => new Date(s.value).getTime() === new Date(start).getTime());
  return slot?.staffIds ?? [];
}

/** Books a time. `staffId` undefined means anyone free. */
export async function createBooking(input: {
  serviceId: string;
  staffId?: string;
  start: string;
  details: BookingDetails;
  source: 'online' | 'admin';
  now?: Date;
}): Promise<BookingResult> {
  const db = getDb();
  const [settings, [service]] = await Promise.all([getSettings(), db.select().from(services).where(eq(services.id, input.serviceId))]);
  if (!service) return { ok: false, error: 'Choose a service.' };
  const asBusiness = input.source === 'admin';
  const candidates = await freeStaffAt(service.id, input.start, { staffId: input.staffId, asBusiness, now: input.now, timeZone: settings.timeZone });

  const startsAt = new Date(input.start);
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
  const { name, email, phone, notes } = input.details;
  return firstFree(candidates, async (staffId) => {
    const [row] = await db
      .insert(bookings)
      .values({ staffId, serviceId: service.id, startsAt, endsAt, price: service.price, customerName: name, customerEmail: email, customerPhone: phone, notes, source: input.source })
      .returning({ id: bookings.id });
    return { ok: true, id: row!.id };
  });
}

/** Whether a customer can still change a booking online (before the cut-off). */
export function customerCanChange(booking: { startsAt: Date; status: string }, settings: Settings, now = new Date()) {
  return booking.status === 'confirmed' && booking.startsAt.getTime() - now.getTime() >= settings.cancelCutoffHours * HOUR;
}

/** Confirmed and not over yet: it can still be moved or cancelled. */
export const isUpcoming = (booking: { endsAt: Date; status: string }, now = new Date()) => booking.status === 'confirmed' && booking.endsAt > now;

/** Where a booking stands for its customer: what their link page can offer. */
export function customerStage(booking: { startsAt: Date; endsAt: Date; status: string }, settings: Settings, now = new Date()) {
  if (booking.status === 'cancelled') return 'cancelled' as const;
  if (booking.endsAt <= now) return 'past' as const;
  return customerCanChange(booking, settings, now) ? ('changeable' as const) : ('too-late' as const);
}

type ChangeBy = 'customer' | 'business';
const TOO_LATE = 'It’s too close to the appointment to change it online. Please contact us.';

/**
 * Moves a booking to a new time, with the same staff member unless `staffId` names another.
 * Returns the old start, for the "moved from" line in emails.
 */
export async function rescheduleBooking(
  id: string,
  change: { start: string; staffId?: string },
  by: ChangeBy,
  now = new Date(),
): Promise<BookingResult & { previousStart?: Date }> {
  const db = getDb();
  const [settings, [found]] = await Promise.all([
    getSettings(),
    db.select({ booking: bookings, durationMinutes: services.durationMinutes }).from(bookings).innerJoin(services, eq(services.id, bookings.serviceId)).where(eq(bookings.id, id)),
  ]);
  const current = found?.booking;
  if (!current || current.status !== 'confirmed') return { ok: false, error: 'This booking was cancelled.' };
  if (by === 'customer' && !customerCanChange(current, settings, now)) return { ok: false, error: TOO_LATE };
  const candidates = await freeStaffAt(current.serviceId, change.start, {
    staffId: change.staffId ?? current.staffId,
    ignoreBookingId: id,
    asBusiness: by === 'business',
    now,
    timeZone: settings.timeZone,
  });

  const startsAt = new Date(change.start);
  const endsAt = new Date(startsAt.getTime() + found.durationMinutes * 60_000);
  const result = await firstFree(candidates, async (staffId) => {
    const [row] = await db
      .update(bookings)
      .set({ staffId, startsAt, endsAt })
      .where(and(eq(bookings.id, id), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id });
    return row ? { ok: true, id } : { ok: false, error: 'This booking was cancelled.' };
  });
  return result.ok ? { ...result, previousStart: current.startsAt } : result;
}

/** Cancels a booking. Customers can only before the cut-off. */
export async function cancelBooking(id: string, by: ChangeBy, now = new Date()): Promise<BookingResult> {
  const db = getDb();
  const [settings, [current]] = await Promise.all([getSettings(), db.select().from(bookings).where(eq(bookings.id, id))]);
  if (!current) return { ok: false, error: 'This booking doesn’t exist.' };
  if (current.status === 'cancelled') return { ok: true, id };
  if (by === 'customer' && !customerCanChange(current, settings, now)) return { ok: false, error: TOO_LATE };
  await db.update(bookings).set({ status: 'cancelled', cancelledAt: now, cancelledBy: by }).where(eq(bookings.id, id));
  return { ok: true, id };
}

// ── One booking ──────────────────────────────────────────────────────────────────

/** A booking with its service and staff member, for its page and emails. */
export async function getBooking(id: string) {
  const [row] = await getDb()
    .select({
      booking: bookings,
      service: { id: services.id, name: services.name, durationMinutes: services.durationMinutes },
      staff: { id: staff.id, name: staff.name, email: staff.email },
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(staff, eq(staff.id, bookings.staffId))
    .where(eq(bookings.id, id));
  return row && { ...row.booking, service: row.service, staff: row.staff };
}
export type BookingWithDetails = NonNullable<Awaited<ReturnType<typeof getBooking>>>;
