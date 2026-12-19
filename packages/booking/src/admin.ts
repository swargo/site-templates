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
  gte,
  ilike,
  isNotNull,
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
import { getSettings, overlapFloor } from './bookings';
import { serviceSchema, settingsSchema, staffSchema, timeOffSchema, type ServiceInput, type SettingsInput, type StaffInput, type TimeOffInput } from './schema';
import { dayBounds, fromMinutes, toMinutes, zonedIso } from './time';

/*
 * The admin's booking pages: services, staff (hours, services, time off), settings, and
 * the bookings list and calendar.
 */

const { bookingSettings, bookings, services, staff, staffHours, staffServices, timeOff, media, user } = schema;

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
        upcoming: sql<number>`(select count(*)::int from ${bookings} b where b.staff_id = ${staff}.id and b.status = 'confirmed' and b.starts_at > now())`,
      })
      .from(staff)
      .leftJoin(media, eq(media.id, staff.photoMediaId))
      .leftJoin(user, eq(user.id, staff.userId))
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

/** Staff by name, for dropdowns and filters. */
export function listStaffOptions() {
  return getDb().select({ id: staff.id, name: staff.name, active: staff.active }).from(staff).orderBy(asc(staff.position), asc(staff.name));
}

/** Services by name, for dropdowns and checkboxes. */
export function listServiceOptions() {
  return getDb()
    .select({ id: services.id, name: services.name, durationMinutes: services.durationMinutes, active: services.active })
    .from(services)
    .orderBy(asc(services.position), asc(services.name));
}

/** A staff member as the editor's values, with their photo and upcoming time off. */
export async function getStaffForEdit(id: string) {
  const db = getDb();
  const [[row], hours, links, off, settings] = await Promise.all([
    db.select({ staff, photoUrl: media.url, photoAlt: media.alt }).from(staff).leftJoin(media, eq(media.id, staff.photoMediaId)).where(eq(staff.id, id)),
    db.select().from(staffHours).where(eq(staffHours.staffId, id)).orderBy(asc(staffHours.weekday), asc(staffHours.startMinute)),
    db.select({ serviceId: staffServices.serviceId }).from(staffServices).where(eq(staffServices.staffId, id)),
    db
      .select()
      .from(timeOff)
      .where(and(eq(timeOff.staffId, id), gt(timeOff.endsAt, sql`now()`)))
      .orderBy(asc(timeOff.startsAt)),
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
  };
  const photo = s.photoMediaId && row.photoUrl ? { id: s.photoMediaId, url: row.photoUrl, alt: row.photoAlt ?? '' } : undefined;
  return { values, photo, timeOff: off, timeZone: settings.timeZone };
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
  const fields = {
    ...data,
    email: data.email ?? null,
    photoMediaId: data.photoMediaId ?? null,
    ...(linkLogin && { userId: userId ?? null }),
    ...(teamFields && { active }),
  };
  try {
    const savedId = await getDb().transaction(async (tx) => {
      const [row] = id ? await tx.update(staff).set(fields).where(eq(staff.id, id)).returning({ id: staff.id }) : await tx.insert(staff).values(fields).returning({ id: staff.id });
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

export async function deleteStaff(id: string): Promise<DeleteResult> {
  try {
    await getDb().delete(staff).where(eq(staff.id, id));
    return { ok: true };
  } catch (error) {
    if (isStillReferenced(error)) return { ok: false, error: 'This person has bookings, so they can’t be deleted. Turn off “Takes bookings” instead.' };
    throw error;
  }
}

/** Which admin logins are linked to which staff members, for the Users page. */
export function listStaffLogins() {
  return getDb().select({ userId: staff.userId, name: staff.name }).from(staff).where(isNotNull(staff.userId));
}

/** The staff member linked to an admin login, if any. */
export async function getStaffIdForUser(userId: string) {
  const [row] = await getDb().select({ id: staff.id }).from(staff).where(eq(staff.userId, userId));
  return row?.id;
}

// ── Time off ─────────────────────────────────────────────────────────────────────

export type SaveTimeOffResult = Result<typeof timeOffSchema>;

/** Adds time off. `from` and `to` are wall-clock times in the business's time zone. */
export async function addTimeOff(staffId: string, input: TimeOffInput): Promise<SaveTimeOffResult> {
  const checked = validate(timeOffSchema, input as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { timeZone } = await getSettings();
  const at = (local: string) => new Date(zonedIso(local.slice(0, 10), local.slice(11, 16), timeZone));
  const [row] = await getDb()
    .insert(timeOff)
    .values({ staffId, startsAt: at(checked.data.from), endsAt: at(checked.data.to), note: checked.data.note })
    .returning({ id: timeOff.id });
  return { ok: true, id: row!.id };
}

/** Deletes time off; with `staffId`, only if it's theirs. */
export async function deleteTimeOff(id: string, staffId?: string) {
  await getDb()
    .delete(timeOff)
    .where(and(eq(timeOff.id, id), staffId ? eq(timeOff.staffId, staffId) : undefined));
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

export const BOOKING_FILTERS = ['upcoming', 'past', 'cancelled', 'all'] as const;
export type BookingFilter = (typeof BOOKING_FILTERS)[number];
const PAGE_SIZE = 25;

/** A page of bookings for the admin. With `staffId`, only that staff member's. */
export async function listAdminBookings({ filter, q, page, staffId }: { filter: BookingFilter; q: string; page: number; staffId?: string }) {
  const now = sql`now()`;
  const where = and(
    {
      upcoming: and(eq(bookings.status, 'confirmed'), gte(bookings.endsAt, now)),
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
      })
      .from(bookings)
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .innerJoin(staff, eq(staff.id, bookings.staffId))
      .where(where)
      // Upcoming soonest first; everything else newest first.
      .orderBy(filter === 'upcoming' ? asc(bookings.startsAt) : desc(bookings.startsAt))
      .limit(PAGE_SIZE)
      .offset(pageOffset(page, PAGE_SIZE)),
    db.select({ n: count() }).from(bookings).where(where),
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
  const [booked, off] = await Promise.all([
    db
      .select({ id: bookings.id, startsAt: bookings.startsAt, endsAt: bookings.endsAt, customerName: bookings.customerName, service: services.name, staffId: bookings.staffId, staff: staff.name })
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
  ]);
  return { bookings: booked, timeOff: off };
}
