import { clientConfig } from '@site-templates/site-kit/config';
import { and, asc, eq, exists, getDb, gt, inArray, isExclusionViolation, isNotNull, isNull, lt, ne, schema, sql, type PgColumn } from '@site-templates/db';
import { cache } from 'react';
import { slotsAcross, type Range, type StaffDay } from './availability';
import { MAX_DURATION_MINUTES, MAX_GAP_MINUTES, type BookingDetails } from './schema';
import { addDays, dateIn, dayBounds, fromMinutes, HOUR, MINUTE, todayIn, wallClock, weekday, zonedIso } from '@site-templates/shared/time';

/*
 * Booking for customers and the admin: settings, what can be booked, open times, and
 * making, moving and cancelling bookings.
 */

const { bookingSettings, bookings, closures, services, staff, staffHours, staffServices, timeOff, media } = schema;

/**
 * The earliest start a booking overlapping `from` can have: no booking is longer than the
 * longest service. A lower bound lets the start-time indexes read only around a period.
 * `extraMinutes` widens it, e.g. for bookings whose gap after them overlaps `from`.
 */
export const overlapFloor = (from: Date, extraMinutes = 0) => new Date(from.getTime() - (MAX_DURATION_MINUTES + extraMinutes) * MINUTE);

export type Settings = typeof bookingSettings.$inferSelect;

/**
 * The booking settings (created with the defaults the first time), with the business's time
 * zone from client.config.ts. Read once per request (React cache), however many functions ask.
 */
export const getSettings = cache(async (): Promise<Settings> => {
  const db = getDb();
  const [row] = await db.select().from(bookingSettings).where(eq(bookingSettings.id, 1));
  const settings =
    row ??
    (await db.insert(bookingSettings).values({ id: 1 }).onConflictDoNothing().returning())[0] ??
    (await db.select().from(bookingSettings).where(eq(bookingSettings.id, 1)))[0]!;
  return { ...settings, timeZone: clientConfig.timeZone };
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

/** Staff who can be booked: taking bookings, with a login, and not removed. See `needsReview`. */
export const bookable = and(eq(staff.active, true), isNotNull(staff.userId), isNull(staff.removedAt));

/**
 * Bookable staff, optionally only those offering `serviceId`, or only `staffId`. (The subquery
 * names the outer table in full: Drizzle writes a single-table query's columns without it.)
 */
const bookableStaff = (serviceId?: string, staffId?: string) =>
  and(
    bookable,
    serviceId ? exists(getDb().select({ one: sql`1` }).from(staffServices).where(and(sql`${staffServices.staffId} = ${staff}.id`, eq(staffServices.serviceId, serviceId)))) : undefined,
    staffId ? eq(staff.id, staffId) : undefined,
  );

/** Services customers can book: active, and offered by at least one bookable staff member. */
export async function listServices(): Promise<PublicService[]> {
  const offered = getDb()
    .select({ one: sql`1` })
    .from(staffServices)
    .innerJoin(staff, eq(staff.id, staffServices.staffId))
    .where(and(sql`${staffServices.serviceId} = ${services}.id`, bookable));
  return getDb()
    .select({ id: services.id, name: services.name, description: services.description, durationMinutes: services.durationMinutes, price: services.price })
    .from(services)
    .where(and(eq(services.active, true), exists(offered)))
    .orderBy(asc(services.position), asc(services.name));
}

/** The bookable staff who offer a service, in their set order. */
export async function listStaffFor(serviceId: string): Promise<PublicStaff[]> {
  const rows = await getDb()
    .select({ id: staff.id, name: staff.name, bio: staff.bio, photoUrl: media.url, photoAlt: media.alt })
    .from(staff)
    .leftJoin(media, eq(media.id, staff.photoMediaId))
    .where(bookableStaff(serviceId))
    .orderBy(asc(staff.position), asc(staff.name));
  return rows.map(({ photoUrl, photoAlt, ...s }) => ({ ...s, photo: photoUrl ? { url: photoUrl, alt: photoAlt ?? '' } : undefined }));
}

/**
 * The dates the booking calendar allows (as far ahead as the furthest anyone offering the
 * service can be booked), and the weekdays they work.
 */
export async function bookingCalendar(serviceId: string, staffId?: string, now = new Date()) {
  const [settings, rows] = await Promise.all([
    getSettings(),
    getDb()
      .selectDistinct({ weekday: staffHours.weekday, windowDays: staff.bookingWindowDays })
      .from(staffHours)
      .innerJoin(staff, eq(staff.id, staffHours.staffId))
      .where(bookableStaff(serviceId, staffId)),
  ]);
  const min = todayIn(settings.timeZone, now);
  return {
    timeZone: settings.timeZone,
    min,
    max: addDays(min, Math.max(0, ...rows.map((r) => r.windowDays))),
    openWeekdays: [...new Set(rows.map((r) => r.weekday))],
  };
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
   * flexible scheduling, minimum notice or the booking window (each staff member's own).
   */
  asBusiness?: boolean;
  now?: Date;
}

/** Start times for a service on a date ('YYYY-MM-DD', business time). */
export async function getSlots(serviceId: string, date: string, options: SlotOptions = {}): Promise<Slot[]> {
  const { staffId, ignoreBookingId, asBusiness = false, now = new Date() } = options;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const db = getDb();
  const [settings, [service], everyone] = await Promise.all([
    getSettings(),
    db.select().from(services).where(eq(services.id, serviceId)),
    db
      .select({
        id: staff.id,
        gapAfterMinutes: staff.gapAfterMinutes,
        slotInterval: staff.slotInterval,
        bookingWindowDays: staff.bookingWindowDays,
        minNoticeHours: staff.minNoticeHours,
        flexible: staff.flexible,
        flexibleGapMinutes: staff.flexibleGapMinutes,
      })
      .from(staff)
      .where(bookableStaff(serviceId, staffId))
      .orderBy(asc(staff.position), asc(staff.name)),
  ]);
  if (!service || (!service.active && !asBusiness)) return [];
  const tz = settings.timeZone;
  const today = todayIn(tz, now);
  // Customers can book each person as far ahead as that person allows.
  const team = asBusiness ? everyone : date < today ? [] : everyone.filter((s) => date <= addDays(today, s.bookingWindowDays));
  if (!team.length) return [];
  const ids = team.map((s) => s.id);

  const day = dayBounds(date, tz);
  const overlapping = (start: PgColumn, end: PgColumn) => and(lt(start, day.end), gt(end, day.start));
  const [hours, booked, off, closed] = await Promise.all([
    db.select().from(staffHours).where(and(inArray(staffHours.staffId, ids), eq(staffHours.weekday, weekday(date)))),
    db
      .select({ staffId: bookings.staffId, startsAt: bookings.startsAt, endsAt: bookings.endsAt, blockedUntil: bookings.blockedUntil })
      .from(bookings)
      .where(
        and(
          inArray(bookings.staffId, ids),
          eq(bookings.status, 'confirmed'),
          // Including the day before's late bookings whose gap runs into this day: found by
          // their end, not blocked_until, as the person's current gap (up to the largest
          // allowed) may be longer than the one a booking was made with.
          lt(bookings.startsAt, day.end),
          gt(bookings.endsAt, new Date(day.start.getTime() - MAX_GAP_MINUTES * MINUTE)),
          gt(bookings.startsAt, overlapFloor(day.start, MAX_GAP_MINUTES)),
          ignoreBookingId ? ne(bookings.id, ignoreBookingId) : undefined,
        ),
      ),
    db.select().from(timeOff).where(and(inArray(timeOff.staffId, ids), overlapping(timeOff.startsAt, timeOff.endsAt))),
    db.select().from(closures).where(overlapping(closures.startsAt, closures.endsAt)),
  ]);

  const at = (minute: number) => (minute >= 1440 ? day.end.getTime() : new Date(zonedIso(date, fromMinutes(minute), tz)).getTime());
  const range = (r: { startsAt: Date; endsAt: Date }): Range => ({ start: r.startsAt.getTime(), end: r.endsAt.getTime() });
  const days = team.map(({ id, gapAfterMinutes, ...rules }) => {
    const staffDay: StaffDay = {
      staffId: id,
      gapAfterMinutes,
      hours: hours.filter((h) => h.staffId === id).map((h) => ({ start: at(h.startMinute), end: at(h.endMinute) })),
      // Each booking holds its time until the end of the gap after it: the gap it was made
      // with (which the database enforces), or the person's current one if that's longer, so
      // raising a gap protects bookings already made too. The query looks back by the largest
      // gap, so drop what's free again before the day starts: an empty day stays empty, which
      // flexible scheduling relies on.
      bookings: booked
        .filter((b) => b.staffId === id)
        .map((b) => ({ start: b.startsAt.getTime(), end: Math.max(b.blockedUntil.getTime(), b.endsAt.getTime() + gapAfterMinutes * MINUTE) }))
        .filter((b) => b.end > day.start.getTime()),
      timeOff: [...off.filter((t) => t.staffId === id), ...closed].map(range),
    };
    return {
      day: staffDay,
      rules: {
        durationMinutes: service.durationMinutes,
        intervalMinutes: rules.slotInterval,
        earliest: now.getTime() + (asBusiness ? 0 : rules.minNoticeHours * HOUR),
        flexible: rules.flexible && !asBusiness,
        gapMinutes: rules.flexibleGapMinutes,
      },
    };
  });
  return slotsAcross(days).map((s) => ({ value: new Date(s.start).toISOString(), staffIds: s.staffIds }));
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

/** One of a staff member's rules, read in the same statement that writes their booking. */
const ruleOf = (staffId: string, rule: PgColumn) => sql<number>`(select ${rule} from ${staff} where ${staff.id} = ${staffId})`;

/**
 * What a booking ending at `endsAt` with this staff member keeps from their rules as they
 * are now: when they're free again (after their gap) and the customer's change cut-off.
 */
const rulesWhenBooked = (endsAt: Date, staffId: string) => ({
  blockedUntil: sql<Date>`${endsAt.toISOString()}::timestamptz + make_interval(mins => ${ruleOf(staffId, staff.gapAfterMinutes)})`,
  cancelCutoffHours: ruleOf(staffId, staff.cancelCutoffHours),
});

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
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * MINUTE);
  const { name, email, phone, notes } = input.details;
  return firstFree(candidates, async (staffId) => {
    const [row] = await db
      .insert(bookings)
      .values({ staffId, serviceId: service.id, startsAt, endsAt, ...rulesWhenBooked(endsAt, staffId), price: service.price, customerName: name, customerEmail: email, customerPhone: phone, notes, source: input.source })
      .returning({ id: bookings.id });
    return { ok: true, id: row!.id };
  });
}

/** Whether a customer can still change a booking online: before its cut-off. */
export function customerCanChange(booking: { startsAt: Date; status: string; cancelCutoffHours: number }, now = new Date()) {
  return booking.status === 'confirmed' && booking.startsAt.getTime() - now.getTime() >= booking.cancelCutoffHours * HOUR;
}

/** Confirmed and not over yet: it can still be moved or cancelled. */
export const isUpcoming = (booking: { endsAt: Date; status: string }, now = new Date()) => booking.status === 'confirmed' && booking.endsAt > now;

/** Upcoming, with someone who can't take it (removed, or no login): an admin needs to move it. In SQL: `toReview` in admin.ts. */
export const needsReview = (booking: { endsAt: Date; status: string; staff: { userId: string | null } }, now = new Date()) =>
  isUpcoming(booking, now) && !booking.staff.userId;

/** Where a booking stands for its customer: what their link page can offer. */
export function customerStage(booking: { startsAt: Date; endsAt: Date; status: string; cancelCutoffHours: number; staff: { userId: string | null } }, now = new Date()) {
  if (booking.status === 'cancelled') return 'cancelled' as const;
  if (booking.endsAt <= now) return 'past' as const;
  if (needsReview(booking, now)) return 'reassigning' as const;
  return customerCanChange(booking, now) ? ('changeable' as const) : ('too-late' as const);
}

type ChangeBy = 'customer' | 'business';
const TOO_LATE = 'It’s too close to the appointment to change it online. Please contact us.';

/**
 * Moves a booking to a new time, with the same staff member unless `staffId` names another
 * (`null`: whoever offering the service is free then).
 * Returns the old start, for the "moved from" line in emails.
 */
export async function rescheduleBooking(
  id: string,
  change: { start: string; staffId?: string | null },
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
  if (by === 'customer' && !customerCanChange(current, now)) return { ok: false, error: TOO_LATE };
  const candidates = await freeStaffAt(current.serviceId, change.start, {
    staffId: change.staffId === null ? undefined : (change.staffId ?? current.staffId),
    ignoreBookingId: id,
    asBusiness: by === 'business',
    now,
    timeZone: settings.timeZone,
  });

  const startsAt = new Date(change.start);
  const endsAt = new Date(startsAt.getTime() + found.durationMinutes * MINUTE);
  const result = await firstFree(candidates, async (staffId) => {
    const [row] = await db
      .update(bookings)
      .set({ staffId, startsAt, endsAt, ...rulesWhenBooked(endsAt, staffId) })
      .where(and(eq(bookings.id, id), eq(bookings.status, 'confirmed')))
      .returning({ id: bookings.id });
    return row ? { ok: true, id } : { ok: false, error: 'This booking was cancelled.' };
  });
  return result.ok ? { ...result, previousStart: current.startsAt } : result;
}

/** Cancels a booking. Customers can only before the cut-off. */
export async function cancelBooking(id: string, by: ChangeBy, now = new Date()): Promise<BookingResult> {
  const db = getDb();
  const [found] = await db.select({ booking: bookings, staffUserId: staff.userId }).from(bookings).innerJoin(staff, eq(staff.id, bookings.staffId)).where(eq(bookings.id, id));
  const current = found?.booking;
  if (!current) return { ok: false, error: 'This booking doesn’t exist.' };
  if (current.status === 'cancelled') return { ok: true, id };
  if (by === 'customer' && !customerCanChange(current, now)) return { ok: false, error: TOO_LATE };
  // Being moved to someone new (see `customerStage`): the business handles it.
  if (by === 'customer' && !found.staffUserId) return { ok: false, error: 'We’re finding someone new for this appointment. Please contact us to change or cancel it.' };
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
      staff: { id: staff.id, name: staff.name, email: staff.email, userId: staff.userId, removedAt: staff.removedAt },
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(staff, eq(staff.id, bookings.staffId))
    .where(eq(bookings.id, id));
  return row && { ...row.booking, service: row.service, staff: row.staff };
}
export type BookingWithDetails = NonNullable<Awaited<ReturnType<typeof getBooking>>>;
