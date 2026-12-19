'use server';

import {
  addTimeOff,
  bookingCalendar,
  cancelBooking,
  createBooking,
  deleteService,
  deleteStaff,
  deleteTimeOff,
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
import { requireUser } from '@/lib/session';

const refresh = () => revalidatePath('/scheduling', 'layout');

/** Signed in, then the change; the Booking pages refresh when it worked. */
async function change<R extends { ok: boolean }>(run: () => Promise<R>): Promise<R> {
  await requireUser();
  const result = await run();
  if (result.ok) refresh();
  return result;
}

// ── Services, staff, time off, settings ─────────────────────────────────────────

export const saveServiceAction = async (input: ServiceInput, id?: string) => change(() => saveService(input, id));
export const saveStaffAction = async (input: StaffInput, id?: string) => change(() => saveStaff(input, id));
export const addTimeOffAction = async (staffId: string, input: TimeOffInput) => change(() => addTimeOff(staffId, input));
export const saveSettingsAction = async (input: SettingsInput) => change(() => saveSettings(input));

/** Returns the reason when it can't be deleted (it has bookings). */
export async function deleteServiceAction(id: string) {
  const result = await change(() => deleteService(id));
  if (!result.ok) return result.error;
}

export async function deleteStaffAction(id: string) {
  const result = await change(() => deleteStaff(id));
  if (!result.ok) return result.error;
  redirect('/scheduling/staff');
}

export async function deleteTimeOffAction(id: string) {
  await change(() => deleteTimeOff(id));
}

// ── Bookings ─────────────────────────────────────────────────────────────────────

/** The calendar's limits for a service and staff member (the business can book any day). */
export async function calendarAction(serviceId: string, staffId: string) {
  await requireUser();
  if (!isUuid(serviceId) || !isUuid(staffId)) return undefined;
  return bookingCalendar(serviceId, staffId);
}

/** Free times for the business: from now, with no flexible-scheduling or notice limits. */
export async function slotsAction(serviceId: string, staffId: string, date: string, ignoreBookingId?: string): Promise<TimeSlot[]> {
  await requireUser();
  if (!isUuid(serviceId) || !isUuid(staffId)) return [];
  return getTimeSlots(serviceId, date, { staffId, ignoreBookingId, asBusiness: true });
}

export type NewBookingResult = { ok: true } | { ok: false; error?: string; errors?: FieldErrors<typeof adminBookingSchema> };

export async function createBookingAction(input: Record<string, unknown>): Promise<NewBookingResult> {
  await requireUser();
  const checked = validate(adminBookingSchema, input);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const { serviceId, staffId, start, notifyCustomer, ...details } = checked.data;
  const result = await createBooking({ serviceId, staffId, start, details, source: 'admin' });
  if (!result.ok) return { ok: false, error: result.error };
  const origin = await siteOrigin();
  after(() => sendBookingEmails('booked', result.id, { origin, customer: notifyCustomer }));
  refresh();
  redirect(`/scheduling/bookings/${result.id}`);
}

export async function rescheduleAction(id: string, to: { start: string; staffId: string }, notifyCustomer: boolean): Promise<string | void> {
  const result = await change(() => rescheduleBooking(id, to, 'business'));
  if (!result.ok) return result.error;
  const origin = await siteOrigin();
  after(() => sendBookingEmails('rescheduled', id, { origin, customer: notifyCustomer, previousStart: result.previousStart }));
}

export async function cancelAction(id: string, notifyCustomer: boolean): Promise<string | void> {
  const result = await change(() => cancelBooking(id, 'business'));
  if (!result.ok) return result.error;
  const origin = await siteOrigin();
  after(() => sendBookingEmails('cancelled', id, { origin, customer: notifyCustomer }));
}
