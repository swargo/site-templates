import { validate, type DeleteResult, type FieldErrors, type SaveResult as Result } from '@site-templates/shared/validation';
import {
  and,
  asc,
  containsPattern,
  count,
  desc,
  eq,
  getDb,
  gt,
  ilike,
  isNotNull,
  isNull,
  isStillReferenced,
  lt,
  or,
  pageCount,
  pageOffset,
  schema,
  sql,
  uniqueViolation,
  type SQL,
} from '@site-templates/db';
import { bookable, getSettings, overlapFloor } from './bookings';
import { rulesInput, serviceSchema, settingsSchema, staffSchema, timeOffSchema, type ServiceInput, type SettingsInput, type StaffInput, type TimeOffInput } from './schema';
import { dayBounds, fromMinutes, toMinutes, zonedIso } from '@site-templates/shared/time';

/*
 * The admin's booking pages: services, staff, time off, settings, and the bookings list and
 * calendar.
 */

const { bookingSettings, bookings, closures, services, staff, staffHours, staffServices, timeOff, media, user } = schema;

/** Staff not removed (removed ones are kept only for their bookings: see `deleteStaff`). */
const current = isNull(staff.removedAt);

// ── Services ─────────────────────────────────────────────────────────────────────

export async function listAdminServices() {
  const db = getDb();
  const [rows, links] = await Promise.all([
    db
      .select({
        id: services.id,
        name: services.name,
        description: services.description,
        durationMinutes: services.durationMinutes,
        price: services.price,
        active: services.active,
        upcoming: sql<number>`(select count(*)::int from ${bookings} b where b.service_id = ${services}.id and b.status = 'confirmed' and b.starts_at > now())`,
      })
      .from(services)
      .orderBy(asc(services.position), asc(services.name)),
    db.select().from(staffServices),
  ]);
  return rows.map((s) => ({ ...s, staffIds: links.filter((l) => l.serviceId === s.id).map((l) => l.staffId) }));
}
export type AdminService = Awaited<ReturnType<typeof listAdminServices>>[number];

export type SaveServiceResult = Result<typeof serviceSchema>;

export async function saveService(input: ServiceInput, id?: string): Promise<SaveServiceResult> {
  const checked = validate(serviceSchema, input as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { staffIds, ...fields } = checked.data;
  const savedId = await getDb().transaction(async (tx) => {
    const [row] = id
      ? await tx.update(services).set(fields).where(eq(services.id, id)).returning({ id: services.id })
      : await tx.insert(services).values(fields).returning({ id: services.id });
    if (!row) throw new Error('Service not found.');
    await tx.delete(staffServices).where(eq(staffServices.serviceId, row.id));
    if (staffIds.length) await tx.insert(staffServices).values(staffIds.map((staffId) => ({ staffId, serviceId: row.id })));
    return row.id;
  });
  return { ok: true, id: savedId };
}

export async function deleteService(id: string): Promise<DeleteResult> {
  try {
    await getDb().delete(services).where(eq(services.id, id));
    return { ok: true };
  } catch (error) {
    if (isStillReferenced(error)) return { ok: false, error: 'This service has bookings, so it can’t be deleted. Turn off “Bookable” to hide it instead.' };
    throw error;
  }
}

// ── Staff ────────────────────────────────────────────────────────────────────────

export async function listAdminStaff() {
  const db = getDb();
  const [rows, hours, links] = await Promise.all([
    db
      .select({
        id: staff.id,
        name: staff.name,
        email: staff.email,
        active: staff.active,
        photoUrl: media.url,
        userName: user.name,
        bookable: sql<boolean>`${bookable}`,
        upcoming: sql<number>`(select count(*)::int from ${bookings} b where b.staff_id = ${staff}.id and b.status = 'confirmed' and b.starts_at > now())`,
      })
      .from(staff)
      .leftJoin(media, eq(media.id, staff.photoMediaId))
      .leftJoin(user, eq(user.id, staff.userId))
      .where(current)
      .orderBy(asc(staff.position), asc(staff.name)),
    db.select({ staffId: staffHours.staffId, weekday: staffHours.weekday }).from(staffHours),
    db.select({ staffId: staffServices.staffId, name: services.name }).from(staffServices).innerJoin(services, eq(services.id, staffServices.serviceId)).orderBy(services.name),
  ]);
  return rows.map((s) => ({
    ...s,
    weekdays: [...new Set(hours.filter((h) => h.staffId === s.id).map((h) => h.weekday))].sort(),
    services: links.filter((l) => l.staffId === s.id).map((l) => l.name),
  }));
}

/** Staff by name, for dropdowns and filters (not removed ones). `bookable`: taking bookings, with a login. */
export function listStaffOptions() {
  return getDb()
    .select({ id: staff.id, name: staff.name, active: staff.active, bookable: sql<boolean>`${bookable}` })
    .from(staff)
    .where(current)
    .orderBy(asc(staff.position), asc(staff.name));
}

/** Services by name, for dropdowns and checkboxes. */
export function listServiceOptions() {
  return getDb()
    .select({ id: services.id, name: services.name, durationMinutes: services.durationMinutes, active: services.active })
    .from(services)
    .orderBy(asc(services.position), asc(services.name));
}

/** A staff member as the editor's values, with their photo. */
export async function getStaffForEdit(id: string) {
  const db = getDb();
  const [[row], hours, links, settings] = await Promise.all([
    db
      .select({ staff, photoUrl: media.url, photoAlt: media.alt })
      .from(staff)
      .leftJoin(media, eq(media.id, staff.photoMediaId))
      .where(and(eq(staff.id, id), current)),
    db.select().from(staffHours).where(eq(staffHours.staffId, id)).orderBy(asc(staffHours.weekday), asc(staffHours.startMinute)),
    db.select({ serviceId: staffServices.serviceId }).from(staffServices).where(eq(staffServices.staffId, id)),
    getSettings(),
  ]);
  if (!row) return undefined;
  const s = row.staff;
  const values: StaffInput = {
    name: s.name,
    bio: s.bio,
    email: s.email ?? '',
    photoMediaId: s.photoMediaId ?? '',
    userId: s.userId ?? '',
    active: s.active,
    serviceIds: links.map((l) => l.serviceId),
    hours: hours.map((h) => ({ weekday: h.weekday, start: fromMinutes(h.startMinute), end: fromMinutes(h.endMinute) })),
    ...rulesInput(s),
  };
  const photo = s.photoMediaId && row.photoUrl ? { id: s.photoMediaId, url: row.photoUrl, alt: row.photoAlt ?? '' } : undefined;
  return { values, photo, timeZone: settings.timeZone };
}

export type SaveStaffResult = Result<typeof staffSchema>;

/**
 * Creates or updates a staff member. Set by whoever runs the team, and left as stored when
 * off: `linkLogin` (the linked admin login, admins only) and `teamFields` (their services
 * and whether they take bookings, not for staff editing their own profile).
 */
export async function saveStaff(
  input: StaffInput,
  id?: string,
  { linkLogin = true, teamFields = true }: { linkLogin?: boolean; teamFields?: boolean } = {},
): Promise<SaveStaffResult> {
  const checked = validate(staffSchema, input as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { serviceIds, hours, userId, active, ...data } = checked.data;
  // Staff need a login to take bookings; only admins set it (`linkLogin`).
  if (linkLogin && !userId) return { ok: false, errors: { userId: 'Choose their login.' } };
  const fields = {
    ...data,
    email: data.email ?? null,
    photoMediaId: data.photoMediaId ?? null,
    ...(linkLogin && { userId }),
    ...(teamFields && { active }),
  };
  try {
    const savedId = await getDb().transaction(async (tx) => {
      // A staff-role login unlinked from this profile loses Booking (see `withoutBooking`).
      if (id && linkLogin) {
        const [before] = await tx.select({ userId: staff.userId }).from(staff).where(eq(staff.id, id));
        if (before?.userId && before.userId !== userId) await withoutBooking(tx, before.userId);
      }
      const [row] = id
        ? await tx.update(staff).set(fields).where(and(eq(staff.id, id), current)).returning({ id: staff.id })
        : await tx.insert(staff).values(fields).returning({ id: staff.id });
      if (!row) throw new Error('Staff member not found.');
      if (teamFields) {
        await tx.delete(staffServices).where(eq(staffServices.staffId, row.id));
        if (serviceIds.length) await tx.insert(staffServices).values(serviceIds.map((serviceId) => ({ staffId: row.id, serviceId })));
      }
      await tx.delete(staffHours).where(eq(staffHours.staffId, row.id));
      if (hours.length) {
        await tx.insert(staffHours).values(hours.map((h) => ({ staffId: row.id, weekday: h.weekday, startMinute: toMinutes(h.start), endMinute: toMinutes(h.end) })));
      }
      return row.id;
    });
    return { ok: true, id: savedId };
  } catch (error) {
    if (uniqueViolation(error) === 'staff_user_unique') return { ok: false, errors: { userId: 'That login is already linked to another staff member.' } };
    throw error;
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

/**
 * Takes Booking away from a staff-role login that's no longer linked to a staff profile:
 * without one it would mean the whole team's bookings. Admins keep everything.
 */
function withoutBooking(tx: Tx, userId: string) {
  return tx
    .update(user)
    .set({ areas: sql`array_remove(${user.areas}, 'scheduling')` })
    .where(and(eq(user.id, userId), eq(user.role, 'staff')));
}

/**
 * Removes a staff member. Someone with bookings is kept for them, with no login, email, hours,
 * services or time off: their upcoming bookings then show as needing review (`needsReview`).
 * A staff-role login linked to them loses Booking (`withoutBooking`).
 */
export async function deleteStaff(id: string) {
  await getDb().transaction(async (tx) => {
    const [row] = await tx.select({ userId: staff.userId }).from(staff).where(eq(staff.id, id));
    if (!row) return;
    if (row.userId) await withoutBooking(tx, row.userId);
    const [booked] = await tx.select({ n: count() }).from(bookings).where(eq(bookings.staffId, id));
    if (!booked?.n) {
      await tx.delete(staff).where(eq(staff.id, id));
      return;
    }
    await tx.update(staff).set({ removedAt: new Date(), active: false, userId: null, email: null }).where(eq(staff.id, id));
    await tx.delete(staffServices).where(eq(staffServices.staffId, id));
    await tx.delete(staffHours).where(eq(staffHours.staffId, id));
    await tx.delete(timeOff).where(eq(timeOff.staffId, id));
  });
}

/** Which admin logins are linked to which staff members, for the Users page. */
export function listStaffLogins() {
  return getDb().select({ userId: staff.userId, name: staff.name }).from(staff).where(isNotNull(staff.userId));
}

/** Staff members with no login (and not removed), who a login could be linked to. */
export function listUnlinkedStaff() {
  return getDb()
    .select({ id: staff.id, name: staff.name })
    .from(staff)
    .where(and(isNull(staff.userId), current))
    .orderBy(asc(staff.position), asc(staff.name));
}

/**
 * Makes a login a staff member, so it has its own bookings and booking rules: links it to
 * `staffId` (one with no login yet), or to a new staff member with its name and email and the
 * default rules (no hours or services yet, so not bookable until those are set).
 */
export async function linkLoginToStaff(login: { id: string; name: string; email: string }, staffId?: string): Promise<DeleteResult> {
  const db = getDb();
  try {
    const [row] = staffId
      ? await db
          .update(staff)
          .set({ userId: login.id })
          .where(and(eq(staff.id, staffId), isNull(staff.userId), current))
          .returning({ id: staff.id })
      : await db.insert(staff).values({ name: login.name, email: login.email, userId: login.id }).returning({ id: staff.id });
    return row ? { ok: true } : { ok: false, error: 'That staff member is already linked to another login.' };
  } catch (error) {
    if (uniqueViolation(error) === 'staff_user_unique') return { ok: false, error: 'You’re already linked to a staff member.' };
    throw error;
  }
}

/** The staff member linked to an admin login, if any. */
export async function getStaffIdForUser(userId: string) {
  const [row] = await getDb().select({ id: staff.id }).from(staff).where(eq(staff.userId, userId));
  return row?.id;
}

// ── Time off ─────────────────────────────────────────────────────────────────────

/** A staff member's upcoming time off (not over yet), soonest first. */
export function listUpcomingTimeOff(staffId: string) {
  return getDb()
    .select({ id: timeOff.id, startsAt: timeOff.startsAt, endsAt: timeOff.endsAt, note: timeOff.note })
    .from(timeOff)
    .where(and(eq(timeOff.staffId, staffId), gt(timeOff.endsAt, sql`now()`)))
    .orderBy(asc(timeOff.startsAt));
}

export type SaveTimeOffResult = Result<typeof timeOffSchema>;

/** Validates a time-off or closure form, with its times as instants in the business's zone. */
async function readPeriod(input: TimeOffInput) {
  const checked = validate(timeOffSchema, input as Record<string, unknown>);
  if (!checked.ok) return checked;
  const { timeZone } = await getSettings();
  const at = (local: string) => new Date(zonedIso(local.slice(0, 10), local.slice(11, 16), timeZone));
  const [startsAt, endsAt] = [at(checked.data.from), at(checked.data.to)];
  // Times in the hour skipped when clocks go forward can come out reversed.
  if (startsAt >= endsAt) return { ok: false as const, errors: { to: 'End after it starts.' } };
  return { ok: true as const, period: { startsAt, endsAt, note: checked.data.note } };
}

export async function addTimeOff(staffId: string, input: TimeOffInput): Promise<SaveTimeOffResult> {
  const read = await readPeriod(input);
  if (!read.ok) return read;
  const [row] = await getDb()
    .insert(timeOff)
    .values({ staffId, ...read.period })
    .returning({ id: timeOff.id });
  return { ok: true, id: row!.id };
}

const closureFields = { id: closures.id, startsAt: closures.startsAt, endsAt: closures.endsAt, note: closures.note };

export async function listUpcomingClosures() {
  return getDb()
    .select(closureFields)
    .from(closures)
    .where(gt(closures.endsAt, sql`now()`))
    .orderBy(asc(closures.startsAt));
}

export async function addClosure(input: TimeOffInput): Promise<SaveTimeOffResult> {
  const read = await readPeriod(input);
  if (!read.ok) return read;
  const [row] = await getDb().insert(closures).values(read.period).returning({ id: closures.id });
  return { ok: true, id: row!.id };
}

export async function deleteClosure(id: string) {
  await getDb().delete(closures).where(eq(closures.id, id));
  return { ok: true as const };
}

/** Deletes one of a staff member's time off entries (nothing if it isn't theirs). */
export async function deleteTimeOff(id: string, staffId: string) {
  await getDb()
    .delete(timeOff)
    .where(and(eq(timeOff.id, id), eq(timeOff.staffId, staffId)));
  return { ok: true as const };
}

// ── Settings ─────────────────────────────────────────────────────────────────────

export type SaveSettingsResult = { ok: true } | { ok: false; errors: FieldErrors<typeof settingsSchema> };

export async function saveSettings(input: SettingsInput): Promise<SaveSettingsResult> {
  const checked = validate(settingsSchema, input as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const values = { ...checked.data, notifyEmail: checked.data.notifyEmail ?? null };
  await getDb()
    .insert(bookingSettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: bookingSettings.id, set: values });
  return { ok: true };
}

// ── Bookings ─────────────────────────────────────────────────────────────────────

export const BOOKING_FILTERS = ['upcoming', 'review', 'past', 'cancelled', 'all'] as const;
export type BookingFilter = (typeof BOOKING_FILTERS)[number];
const PAGE_SIZE = 25;

/** Upcoming bookings with someone who can't take them: see `needsReview`. */
/** Confirmed and not over yet, as `isUpcoming` in bookings.ts. */
const upcoming = () => and(eq(bookings.status, 'confirmed'), gt(bookings.endsAt, sql`now()`));
const toReview = () => and(upcoming(), isNull(staff.userId));

/** How many bookings need an admin to move them to someone else. */
export async function countBookingsToReview() {
  const [row] = await getDb().select({ n: count() }).from(bookings).innerJoin(staff, eq(staff.id, bookings.staffId)).where(toReview());
  return row?.n ?? 0;
}

/** A page of bookings for the admin. With `staffId`, only that staff member's. */
export async function listAdminBookings({ filter, q, page, staffId }: { filter: BookingFilter; q: string; page: number; staffId?: string }) {
  const now = sql`now()`;
  const where = and(
    {
      upcoming: upcoming(),
      review: toReview(),
      past: and(eq(bookings.status, 'confirmed'), lt(bookings.endsAt, now)),
      cancelled: eq(bookings.status, 'cancelled'),
      all: undefined,
    }[filter] as SQL | undefined,
    q ? or(ilike(bookings.customerName, containsPattern(q)), ilike(bookings.customerEmail, containsPattern(q)), ilike(bookings.customerPhone, containsPattern(q))) : undefined,
    staffId ? eq(bookings.staffId, staffId) : undefined,
  );
  const db = getDb();
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: bookings.id,
        startsAt: bookings.startsAt,
        status: bookings.status,
        customerName: bookings.customerName,
        service: services.name,
        staff: staff.name,
        needsReview: sql<boolean>`${toReview()}`,
      })
      .from(bookings)
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .innerJoin(staff, eq(staff.id, bookings.staffId))
      .where(where)
      // Upcoming soonest first; everything else newest first.
      .orderBy(filter === 'upcoming' || filter === 'review' ? asc(bookings.startsAt) : desc(bookings.startsAt))
      .limit(PAGE_SIZE)
      .offset(pageOffset(page, PAGE_SIZE)),
    db.select({ n: count() }).from(bookings).innerJoin(staff, eq(staff.id, bookings.staffId)).where(where),
  ]);
  return { rows, total: total?.n ?? 0, pageCount: pageCount(total?.n ?? 0, PAGE_SIZE) };
}

/**
 * Confirmed bookings and time off from `fromDate` up to (not including) `toDate`, business
 * time, for the calendar.
 */
export async function listCalendar(fromDate: string, toDate: string, staffId?: string) {
  const { timeZone } = await getSettings();
  const from = dayBounds(fromDate, timeZone).start;
  const to = dayBounds(toDate, timeZone).start;
  const db = getDb();
  const [booked, off, closed] = await Promise.all([
    db
      .select({ id: bookings.id, startsAt: bookings.startsAt, endsAt: bookings.endsAt, customerName: bookings.customerName, service: services.name, staffId: bookings.staffId, staff: staff.name, needsReview: sql<boolean>`${toReview()}` })
      .from(bookings)
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .innerJoin(staff, eq(staff.id, bookings.staffId))
      .where(
        and(
          eq(bookings.status, 'confirmed'),
          lt(bookings.startsAt, to),
          gt(bookings.startsAt, overlapFloor(from)),
          gt(bookings.endsAt, from),
          staffId ? eq(bookings.staffId, staffId) : undefined,
        ),
      )
      .orderBy(asc(bookings.startsAt)),
    db
      .select({ id: timeOff.id, startsAt: timeOff.startsAt, endsAt: timeOff.endsAt, note: timeOff.note, staffId: timeOff.staffId, staff: staff.name })
      .from(timeOff)
      .innerJoin(staff, eq(staff.id, timeOff.staffId))
      .where(and(lt(timeOff.startsAt, to), gt(timeOff.endsAt, from), staffId ? eq(timeOff.staffId, staffId) : undefined)),
    db
      .select(closureFields)
      .from(closures)
      .where(and(lt(closures.startsAt, to), gt(closures.endsAt, from))),
  ]);
  return { bookings: booked, timeOff: off, closures: closed };
}
