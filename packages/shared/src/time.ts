/**
 * Small time-zone helpers built on Intl, so no date library is needed.
 * Dates are 'YYYY-MM-DD' strings and times 'HH:mm', both wall-clock in a given zone.
 */

/** Whether this is an IANA time zone Intl knows (America/Denver, UTC); abbreviations like EST aren't. */
export function isTimeZone(zone: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone.includes('/') || zone === 'UTC';
  } catch {
    return false;
  }
}

/** Lengths of time in milliseconds, for epoch-millisecond math. */
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

const formatters = new Map<string, Intl.DateTimeFormat>();
/** One formatter per locale, options and zone: building one is slow, and slot math needs hundreds. */
function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formatters.get(key);
  if (!f) formatters.set(key, (f = new Intl.DateTimeFormat(locale, options)));
  return f;
}

/** The UTC offset of `timeZone` at `instant`, as "+HH:MM" / "-HH:MM". */
function offsetAt(instant: Date, timeZone: string) {
  const part = formatter('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(instant)
    .find((p) => p.type === 'timeZoneName')?.value;
  // "GMT-07:00", or plain "GMT" for UTC.
  return part && part !== 'GMT' ? part.slice(3) : '+00:00';
}

/** A wall-clock date and time in `timeZone` as an ISO instant with its offset. */
export function zonedIso(date: string, time: string, timeZone: string) {
  // Guess with the offset at that time UTC, then correct once: right except within
  // the hour of a DST change, where the shop is closed anyway.
  const guess = new Date(`${date}T${time}:00Z`);
  const offset = offsetAt(new Date(guess.getTime() - parseOffset(offsetAt(guess, timeZone))), timeZone);
  return `${date}T${time}:00${offset}`;
}

function parseOffset(offset: string) {
  const sign = offset.startsWith('-') ? -1 : 1;
  const [h = 0, m = 0] = offset.slice(1).split(':').map(Number);
  return sign * (h * 60 + m) * 60_000;
}

/** Today's date ('YYYY-MM-DD') in `timeZone`. */
export function todayIn(timeZone: string, now = new Date()) {
  return dateIn(now, timeZone);
}

/** The calendar date of `instant` in `timeZone`. */
export function dateIn(instant: Date, timeZone: string) {
  // en-CA formats dates as YYYY-MM-DD.
  return formatter('en-CA', { timeZone }).format(instant);
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Day of the week of a 'YYYY-MM-DD' date, 0 = Sunday. */
export function weekday(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** "HH:mm" → minutes after midnight. */
export function toMinutes(time: string) {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Minutes after midnight → "HH:mm". */
export function fromMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** The wall-clock date and minutes after midnight of `instant` in `timeZone`. */
export function wallClock(instant: Date, timeZone: string) {
  const parts = formatter('en-US', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { date: dateIn(instant, timeZone), minutes: get('hour') * 60 + get('minute') };
}

/** Midnight at the start of `date` in `timeZone`, and at the start of the next day. */
export function dayBounds(date: string, timeZone: string) {
  return { start: new Date(zonedIso(date, '00:00', timeZone)), end: new Date(zonedIso(addDays(date, 1), '00:00', timeZone)) };
}
