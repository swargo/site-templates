'use server';

import {
  addTimeOff,
  bookingCalendar,
  cancelBooking,
  createBooking,
  deleteService,
  deleteStaff,
  deleteTimeOff,
  getBooking,
  getTimeSlots,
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
import { allowOnly, requireAdmin, requireScheduling, requireWholeTeam } from '@/lib/session';

const refresh = () => revalidatePath('/scheduling', 'layout');

/*
 * Every action checks access first (see lib/session). Staff linked to a staff profile
 * (`own`) work with their own bookings, hours and time off only.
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

export async function addTimeOffAction(staffId: string, input: TimeOffInput) {
  allowOnly((await requireScheduling()).staffId, staffId);
  return change(() => addTimeOff(staffId, input));
}

export async function saveSettingsAction(input: SettingsInput) {
  await requireAdmin();
  return change(() => saveSettings(input));
}

/** Returns the reason when it can't be deleted (it has bookings). */
export async function deleteServiceAction(id: string) {
  await requireWholeTeam();
  const result = await change(() => deleteService(id));
  if (!result.ok) return result.error;
}

export async function deleteStaffAction(id: string) {
  await requireWholeTeam();
  const result = await change(() => deleteStaff(id));
  if (!result.ok) return result.error;
  redirect('/scheduling/staff');
}

export async function deleteTimeOffAction(id: string) {
  const { staffId: own } = await requireScheduling();
  await change(() => deleteTimeOff(id, own));
}

// ── Bookings ─────────────────────────────────────────────────────────────────────

/** The calendar's limits for a service and staff member (the business can book any day). */
export async function calendarAction(serviceId: string, staffId: string) {
  allowOnly((await requireScheduling()).staffId, staffId);
  if (!isUuid(serviceId) || !isUuid(staffId)) return undefined;
  return bookingCalendar(serviceId, staffId);
}

/** Free times for the business: from now, with no flexible-scheduling or notice limits. */
export async function slotsAction(serviceId: string, staffId: string, date: string, ignoreBookingId?: string): Promise<TimeSlot[]> {
  allowOnly((await requireScheduling()).staffId, staffId);
  if (!isUuid(serviceId) || !isUuid(staffId)) return [];
  return getTimeSlots(serviceId, date, { staffId, ignoreBookingId, asBusiness: true });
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

export async function rescheduleAction(id: string, to: { start: string; staffId: string }, notifyCustomer: boolean): Promise<string | void> {
  allowOnly(await requireBooking(id), to.staffId);
  const result = await change(() => rescheduleBooking(id, to, 'business'));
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
