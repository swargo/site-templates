'use server';

import {
  addClosure,
  addTimeOff,
  bookingCalendar,
  cancelBooking,
  createBooking,
  deleteClosure,
  deleteService,
  deleteStaff,
  deleteTimeOff,
  getBooking,
  getTimeSlots,
  linkLoginToStaff,
  rescheduleBooking,
  saveService,
  saveSettings,
  saveStaff,
  sendBookingEmails,
  type TimeSlot,
} from '@site-templates/booking';
import { adminBookingSchema, type ServiceInput, type SettingsInput, type StaffInput, type TimeOffInput } from '@site-templates/booking/schema';
import { siteOrigin } from '@site-templates/site-kit/request';
import { isUuid, validate, type FieldErrors } from '@site-templates/shared/validation';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { allowOnly, requireOwnStaff, requireScheduling, requireSchedulingAdmin, requireWholeTeam } from '@/lib/session';

const refresh = () => revalidatePath('/scheduling', 'layout');

/*
 * Every action checks access first (see lib/session). Staff linked to a staff profile
 * (`own`) work with their own bookings and profile only; time off is always the user's own.
 */

/** The change, then the Booking pages refresh when it worked. */
async function change<R extends { ok: boolean }>(run: () => Promise<R>): Promise<R> {
  const result = await run();
  if (result.ok) refresh();
  return result;
}

/** A booking this user may change. */
async function requireBooking(id: string) {
  const { staffId: own } = await requireScheduling();
  if (own) allowOnly(own, isUuid(id) ? (await getBooking(id))?.staffId : undefined);
  return own;
}

// ── Services, staff, time off, settings ─────────────────────────────────────────

export async function saveServiceAction(input: ServiceInput, id?: string) {
  await requireWholeTeam();
  return change(() => saveService(input, id));
}

/**
 * Only admins change which login a staff member is linked to. Staff editing their own
 * profile change their details and hours, not their services or whether they take bookings.
 */
export async function saveStaffAction(input: StaffInput, id?: string) {
  const { user, staffId: own } = await requireScheduling();
  allowOnly(own, id);
  return change(() => saveStaff(input, id, { linkLogin: user.isAdmin, teamFields: !own }));
}

export async function addTimeOffAction(input: TimeOffInput) {
  const staffId = await requireOwnStaff();
  return change(() => addTimeOff(staffId, input));
}

/**
 * An admin taking bookings themselves: links their own login to a staff member with no login
 * (`staffId`), or to a new one.
 */
export async function becomeStaffAction(staffId?: string) {
  const { user } = await requireSchedulingAdmin();
  if (staffId !== undefined && !isUuid(staffId)) return { ok: false as const, error: 'Choose a staff member.' };
  return change(() => linkLoginToStaff({ id: user.id, name: user.name, email: user.email }, staffId));
}

export async function saveSettingsAction(input: SettingsInput) {
  await requireSchedulingAdmin();
  return change(() => saveSettings(input));
}

export async function addClosureAction(input: TimeOffInput) {
  await requireSchedulingAdmin();
  return change(() => addClosure(input));
}

export async function deleteClosureAction(id: string) {
  await requireSchedulingAdmin();
  if (isUuid(id)) await change(() => deleteClosure(id));
}

/** Returns the reason when it can't be deleted (it has bookings). */
export async function deleteServiceAction(id: string) {
  await requireWholeTeam();
  const result = await change(() => deleteService(id));
  if (!result.ok) return result.error;
}

export async function deleteStaffAction(id: string) {
  await requireWholeTeam();
  if (!isUuid(id)) return;
  await deleteStaff(id);
  refresh();
  redirect('/scheduling/staff');
}

export async function deleteTimeOffAction(id: string) {
  const staffId = await requireOwnStaff();
  if (isUuid(id)) await change(() => deleteTimeOff(id, staffId));
}

// ── Bookings ─────────────────────────────────────────────────────────────────────

/**
 * The staff member a calendar or time list is for (undefined: anyone offering the service, from
 * an empty `staffId`), or null when it isn't valid. Staff linked to a profile only get their own.
 */
async function slotTarget(serviceId: string, staffId: string) {
  const who = staffId || undefined;
  allowOnly((await requireScheduling()).staffId, who);
  return isUuid(serviceId) && (!who || isUuid(who)) ? { who } : null;
}

/** The calendar's limits for a service and staff member (the business can book any day). */
export async function calendarAction(serviceId: string, staffId: string) {
  const target = await slotTarget(serviceId, staffId);
  return target ? bookingCalendar(serviceId, target.who) : undefined;
}

/** Free times for the business: from now, with no flexible-scheduling or notice limits. */
export async function slotsAction(serviceId: string, staffId: string, date: string, ignoreBookingId?: string): Promise<TimeSlot[]> {
  const target = await slotTarget(serviceId, staffId);
  return target ? getTimeSlots(serviceId, date, { staffId: target.who, ignoreBookingId, asBusiness: true }) : [];
}

export type NewBookingResult = { ok: true } | { ok: false; error?: string; errors?: FieldErrors<typeof adminBookingSchema> };

export async function createBookingAction(input: Record<string, unknown>): Promise<NewBookingResult> {
  const { staffId: own } = await requireScheduling();
  const checked = validate(adminBookingSchema, input);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { serviceId, staffId, start, notifyCustomer, ...details } = checked.data;
  allowOnly(own, staffId);
  const result = await createBooking({ serviceId, staffId, start, details, source: 'admin' });
  if (!result.ok) return { ok: false, error: result.error };
  const origin = await siteOrigin();
  after(() => sendBookingEmails('booked', result.id, { origin, customer: notifyCustomer }));
  refresh();
  redirect(`/scheduling/bookings/${result.id}`);
}

/** Empty `to.staffId`: whoever offering the service is free at that time. */
export async function rescheduleAction(id: string, to: { start: string; staffId: string }, notifyCustomer: boolean): Promise<string | void> {
  const staffId = to.staffId || null;
  allowOnly(await requireBooking(id), staffId);
  if (staffId && !isUuid(staffId)) return 'Choose who it’s with.';
  const result = await change(() => rescheduleBooking(id, { start: to.start, staffId }, 'business'));
  if (!result.ok) return result.error;
  const origin = await siteOrigin();
  after(() => sendBookingEmails('rescheduled', id, { origin, customer: notifyCustomer, previousStart: result.previousStart }));
}

export async function cancelAction(id: string, notifyCustomer: boolean): Promise<string | void> {
  await requireBooking(id);
  const result = await change(() => cancelBooking(id, 'business'));
  if (!result.ok) return result.error;
  const origin = await siteOrigin();
  after(() => sendBookingEmails('cancelled', id, { origin, customer: notifyCustomer }));
}
