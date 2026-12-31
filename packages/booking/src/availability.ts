/*
 * Which start times a staff member can take a booking at, on one day. Pure (no database),
 * so the rules can be tested on their own. Times are epoch milliseconds.
 */

import { MINUTE } from '@site-templates/shared/time';

export interface Range {
  start: number;
  end: number;
}

export interface StaffDay {
  staffId: string;
  /** Their working hours that day (one range per stretch, so breaks are gaps). */
  hours: Range[];
  /** Their confirmed bookings that day, each up to when they're free again (its gap included). */
  bookings: Range[];
  /** Minutes they keep free after a booking: a new one needs this much room before the next. */
  gapAfterMinutes: number;
  /** Their time off, and the business's closures, overlapping the day. */
  timeOff: Range[];
}

/** One staff member's rules for a booking of one service (the rules are each person's own). */
export interface SlotRules {
  durationMinutes: number;
  /** Minutes between the start times offered. */
  intervalMinutes: number;
  /** Nothing starts before this: now plus the minimum notice. */
  earliest: number;
  /**
   * Flexible scheduling. A day with no bookings is open; once it has some, only times next
   * to them are offered (finishing, gap included, at most `gapMinutes` before one starts,
   * or starting at most `gapMinutes` after one's gap ends), so the day stays packed.
   */
  flexible: boolean;
  gapMinutes: number;
}

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

/** The start times one staff member can take on one day, in order. */
export function startTimes(day: StaffDay, rules: SlotRules): number[] {
  const duration = rules.durationMinutes * MINUTE;
  /** What a new booking takes from the day: the appointment, then the gap after it. */
  const reserved = duration + day.gapAfterMinutes * MINUTE;
  const step = rules.intervalMinutes * MINUTE;
  const gap = rules.gapMinutes * MINUTE;
  const packed = rules.flexible && day.bookings.length > 0;

  // The regular grid from each stretch's start…
  const candidates = new Set<number>();
  for (const h of day.hours) for (let t = h.start; t + duration <= h.end; t += step) candidates.add(t);
  // …and, when packing the day, the times right next to each booking (even off the grid),
  // then stepping away from it up to the allowed gap.
  if (packed) {
    for (const b of day.bookings) {
      for (let k = 0; k < gap; k += step) {
        candidates.add(b.end + k);
        candidates.add(b.start - reserved - k);
      }
      candidates.add(b.end + gap);
      candidates.add(b.start - reserved - gap);
    }
  }

  return [...candidates]
    .filter((start) => {
      const slot = { start, end: start + duration };
      // The gap only keeps bookings apart: it can run past their hours or into time off.
      const held = { start, end: start + reserved };
      if (start < rules.earliest) return false;
      if (!day.hours.some((h) => slot.start >= h.start && slot.end <= h.end)) return false;
      if (day.timeOff.some((t) => overlaps(slot, t))) return false;
      if (day.bookings.some((b) => overlaps(held, b))) return false;
      if (!packed) return true;
      return day.bookings.some((b) => (held.start >= b.end && held.start - b.end <= gap) || (held.end <= b.start && b.start - held.end <= gap));
    })
    .sort((a, b) => a - b);
}

/**
 * Start times across several staff members, each with their own rules: each time, with
 * who's free then (in the order given).
 */
export function slotsAcross(days: { day: StaffDay; rules: SlotRules }[]): { start: number; staffIds: string[] }[] {
  const byStart = new Map<number, string[]>();
  for (const { day, rules } of days) for (const start of startTimes(day, rules)) byStart.set(start, [...(byStart.get(start) ?? []), day.staffId]);
  return [...byStart].sort(([a], [b]) => a - b).map(([start, staffIds]) => ({ start, staffIds }));
}
