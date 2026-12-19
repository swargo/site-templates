import { getBooking, manageUrl, readManageToken } from '@site-templates/booking';
import { icsFile } from '@site-templates/booking/ics';
import { siteOrigin } from '@site-templates/site-kit/request';
import { site } from '@/site.config';

/** The booking as a calendar file (.ics), to add to the customer's calendar. Behind the same private token as its page. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const id = readManageToken(decodeURIComponent((await params).token));
  const booking = id ? await getBooking(id) : undefined;
  if (!booking || booking.status !== 'confirmed') return new Response('Not found', { status: 404 });
  const origin = await siteOrigin();
  const manage = manageUrl(origin, booking.id);
  const body = icsFile({
    uid: `${booking.id}@${new URL(origin).hostname}`,
    // Seconds from booking to its latest change, rounded up: 0 at first, larger after each change.
    sequence: Math.ceil((booking.updatedAt.getTime() - booking.createdAt.getTime()) / 1000),
    start: booking.startsAt,
    end: booking.endsAt,
    title: `${booking.service.name} with ${booking.staff.name} (${site.name})`,
    description: `Booked for ${booking.customerName}. To reschedule or cancel: ${manage}`,
    url: manage,
    organizer: site.name,
  });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="appointment.ics"',
      // Private, and it changes when the booking moves.
      'Cache-Control': 'private, no-store',
    },
  });
}
