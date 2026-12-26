import { layout, sendEmail, type EmailRow } from '@site-templates/email';
import { ADMIN, FEATURES } from '@site-templates/site-kit/features';
import { clientConfig as client } from '@site-templates/site-kit/config';
import { getBooking, getSettings, type BookingWithDetails, type Settings } from './bookings';
import { formatPrice, formatWhen } from './format';
import { calendarFileUrl, manageUrl } from './manage-token';

/*
 * The emails a booking sends: to the customer (with their private link to cancel or
 * reschedule) and to the business (the staff member, and the notification address in
 * settings). Sending never fails a booking: a problem is logged.
 */

type BookingEvent = 'booked' | 'rescheduled' | 'cancelled';

interface Options {
  /** The site's origin (https://acme.com), for links. */
  origin: string;
  /** Email the customer. */
  customer?: boolean;
  /** Email the business. */
  business?: boolean;
  /** For a reschedule: when it was before. */
  previousStart?: Date;
}

export async function sendBookingEmails(event: BookingEvent, bookingId: string, { origin, customer = true, business = true, previousStart }: Options) {
  const [booking, settings] = await Promise.all([getBooking(bookingId), getSettings()]);
  if (!booking) return;
  await Promise.all([customer && sendToCustomer(event, booking, settings, origin, previousStart), business && sendToBusiness(event, booking, settings, origin, previousStart)]);
}

const rows = (b: BookingWithDetails, settings: Settings, previousStart?: Date): EmailRow[] => [
  ['What', b.service.name],
  ['When', formatWhen(b.startsAt, settings.timeZone)],
  previousStart && previousStart.getTime() !== b.startsAt.getTime() && ['Was', formatWhen(previousStart, settings.timeZone)],
  ['With', b.staff.name],
  ['Price', formatPrice(b.price)],
];

function sendToCustomer(event: BookingEvent, b: BookingWithDetails, settings: Settings, origin: string, previousStart?: Date) {
  const business = client.name;
  const when = formatWhen(b.startsAt, settings.timeZone);
  const content = {
    booked: { subject: `Booked: ${b.service.name}, ${when}`, heading: 'You’re booked', intro: `Thanks, ${b.customerName}. Here are the details of your appointment with ${business}.` },
    rescheduled: { subject: `Changed: ${b.service.name}, ${when}`, heading: 'Your appointment has changed', intro: `Hi ${b.customerName}, your appointment with ${business} has changed. Here are the new details.` },
    cancelled: { subject: `Cancelled: ${b.service.name}, ${when}`, heading: 'Your appointment is cancelled', intro: `Hi ${b.customerName}, your appointment with ${business} has been cancelled.` },
  }[event];
  const body = layout({
    heading: content.heading,
    intro: content.intro,
    rows: rows(b, settings, previousStart),
    button: event === 'cancelled' ? { label: 'Book again', href: `${origin}${FEATURES.scheduling.path}/book` } : { label: 'Reschedule or cancel', href: manageUrl(origin, b.id) },
    links: event === 'cancelled' ? [] : [{ label: 'Add to calendar', href: calendarFileUrl(origin, b.id) }],
    outro: event !== 'cancelled' && b.cancelCutoffHours > 0 ? `You can reschedule or cancel online until ${b.cancelCutoffHours} hours before.` : undefined,
  });
  return sendEmail({ to: b.customerEmail, subject: content.subject, ...body, replyTo: settings.notifyEmail ?? b.staff.email ?? undefined });
}

function sendToBusiness(event: BookingEvent, b: BookingWithDetails, settings: Settings, origin: string, previousStart?: Date) {
  const to = [...new Set([b.staff.email, settings.notifyEmail].filter((e): e is string => Boolean(e)))];
  if (!to.length) return;
  const when = formatWhen(b.startsAt, settings.timeZone);
  const verb = { booked: 'New booking', rescheduled: 'Rescheduled', cancelled: 'Cancelled' }[event];
  const body = layout({
    heading: `${verb}: ${b.customerName}`,
    rows: [
      ...rows(b, settings, previousStart),
      ['Customer', b.customerName],
      ['Email', b.customerEmail],
      b.customerPhone && ['Phone', b.customerPhone],
      b.notes && ['Notes', b.notes],
      event === 'cancelled' && b.cancelledBy && ['Cancelled by', b.cancelledBy === 'customer' ? 'The customer' : 'The business'],
    ],
    button: { label: 'Open in the admin', href: `${origin}${ADMIN.path}/scheduling/bookings/${b.id}` },
  });
  return sendEmail({ to, subject: `${verb}: ${b.customerName}, ${b.service.name}, ${when}`, ...body, replyTo: b.customerEmail });
}
