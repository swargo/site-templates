/*
 * One appointment as an iCalendar (.ics) file, which Apple Calendar, Google Calendar and
 * Outlook all open to add the event. Pure, so it's testable without a database.
 */

export interface CalendarEvent {
  /** Stays the same across reschedules, so calendars update the event instead of adding another. */
  uid: string;
  /** Goes up with each change, so calendars take a newer copy over the one they have (SEQUENCE). */
  sequence?: number;
  start: Date;
  end: Date;
  title: string;
  description?: string;
  url?: string;
  /** For the file's PRODID, e.g. the business's name. */
  organizer: string;
  /** When the file was made (DTSTAMP). */
  now?: Date;
}

/** "20261223T173000Z": UTC, so the event lands at the right time in any calendar's zone. */
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Text values escape backslashes, semicolons, commas and newlines. */
const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** Lines longer than 75 characters continue on the next line after a space (RFC 5545 folding). */
const fold = (line: string) => line.match(/.{1,74}/gu)!.join('\r\n ');

export function icsFile(event: CalendarEvent) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${text(event.organizer)}//Booking//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `SEQUENCE:${event.sequence ?? 0}`,
    `DTSTAMP:${stamp(event.now ?? new Date())}`,
    `DTSTART:${stamp(event.start)}`,
    `DTEND:${stamp(event.end)}`,
    `SUMMARY:${text(event.title)}`,
    event.description && `DESCRIPTION:${text(event.description)}`,
    event.url && `URL:${event.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.filter((l): l is string => Boolean(l)).map(fold).join('\r\n') + '\r\n';
}
