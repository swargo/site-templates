import type { TimeSlot } from '@swargo/design-system';
import { schedule } from '@/schedule.config';
import { addDays, addMinutes, fromMinutes, todayIn, toMinutes, weekday, zonedIso } from './time';
import type { Booking, Service } from './types';

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

/** First and last bookable dates, for the Calendar's min/max. */
export function bookingRange(now = new Date()) {
  const min = todayIn(schedule.timeZone, now);
  return { min, max: addDays(min, schedule.bookingWindowDays) };
}

/** Whether the business is open at all on `date`. */
export function isOpenOn(date: string) {
  return schedule.hours[weekday(date)] !== undefined;
}

/** Start times for `service` on `date`, with taken or too-soon times disabled. */
export function slotsFor(date: string, service: Service, bookings: Booking[], now = new Date()): TimeSlot[] {
  const hours = schedule.hours[weekday(date)];
  if (!hours) return [];

  const earliest = now.getTime() + schedule.minNoticeHours * 3_600_000;
  const taken = bookings
    .filter((b) => b.status === 'confirmed')
    .map((b) => [new Date(b.start).getTime(), new Date(b.end).getTime()] as const);

  const slots: TimeSlot[] = [];
  const close = toMinutes(hours.close);
  for (let m = toMinutes(hours.open); m + service.durationMinutes <= close; m += schedule.slotInterval) {
    const start = zonedIso(date, fromMinutes(m), schedule.timeZone);
    const startMs = new Date(start).getTime();
    const endMs = new Date(addMinutes(start, service.durationMinutes)).getTime();
    slots.push({
      value: start,
      group: m < 12 * 60 ? 'Morning' : 'Afternoon',
      disabled: startMs < earliest || taken.some(([s, e]) => overlaps(startMs, endMs, s, e)),
    });
  }
  return slots;
}
