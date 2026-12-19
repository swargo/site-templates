/*
 * Which start times a staff member can take a booking at, on one day. Pure (no database),
 * so the rules can be tested on their own. Times are epoch milliseconds.
 */

const MINUTE = 60_000;

export interface Range {
  start: number;
  end: number;
}

export interface StaffDay {
  staffId: string;
  /** Their working hours that day (one range per stretch, so breaks are gaps). */
  hours: Range[];
  /** Their confirmed bookings that day. */
  bookings: Range[];
  /** Their time off overlapping the day. */
  timeOff: Range[];
}

export interface SlotRules {
  durationMinutes: number;
  /** Minutes between the start times offered. */
  intervalMinutes: number;
  /** Nothing starts before this: now plus the minimum notice. */
  earliest: number;
  /**
   * Flexible scheduling. A day with no bookings is open; once it has some, only times next
   * to them are offered (ending at most `gapMinutes` before one starts, or starting at most
   * `gapMinutes` after one ends), so the day stays packed.
   */
  flexible: boolean;
  gapMinutes: number;
}

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

/** The start times one staff member can take on one day, in order. */
export function startTimes(day: StaffDay, rules: SlotRules): number[] {
  const duration = rules.durationMinutes * MINUTE;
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
        candidates.add(b.start - duration - k);
      }
      candidates.add(b.end + gap);
      candidates.add(b.start - duration - gap);
    }
  }

  const busy = [...day.bookings, ...day.timeOff];
  return [...candidates]
    .filter((start) => {
      const slot = { start, end: start + duration };
      if (start < rules.earliest) return false;
      if (!day.hours.some((h) => slot.start >= h.start && slot.end <= h.end)) return false;
      if (busy.some((b) => overlaps(slot, b))) return false;
      if (!packed) return true;
      return day.bookings.some((b) => (slot.start >= b.end && slot.start - b.end <= gap) || (slot.end <= b.start && b.start - slot.end <= gap));
    })
    .sort((a, b) => a - b);
}

/** Start times across several staff members: each time, with who's free then (in the order given). */
export function slotsAcross(days: StaffDay[], rules: SlotRules): { start: number; staffIds: string[] }[] {
  const byStart = new Map<number, string[]>();
  for (const day of days) for (const start of startTimes(day, rules)) byStart.set(start, [...(byStart.get(start) ?? []), day.staffId]);
  return [...byStart].sort(([a], [b]) => a - b).map(([start, staffIds]) => ({ start, staffIds }));
}
