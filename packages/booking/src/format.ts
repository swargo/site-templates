/*
 * Formatting for the booking pages, the admin and emails. Times are always shown in the
 * business's time zone. Safe in the browser.
 */

import { formatMoney } from '@site-templates/shared/money';
import { clientConfig } from '@site-templates/site-kit/config';

/** Cents as a price: 12000 → "$120"; 0 → "Free". */
export const formatPrice = (cents: number) => (cents === 0 ? 'Free' : formatMoney(cents, clientConfig.currency).replace(/\.00$/, ''));

/** 90 → "1 hr 30 min". */
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(' ') || '0 min';
}

/** "Wednesday, December 16, 2026 at 9:30 AM". */
export const formatWhen = (instant: Date | string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short', timeZone }).format(new Date(instant));

/** "America/New_York" → "New York". */
export const zoneLabel = (timeZone: string) => timeZone.split('/').pop()!.replaceAll('_', ' ');

/** Indexed by weekday number, 0 = Sunday. */
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Weekday numbers in the order the admin lists them: Monday first. */
export const WEEK_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];
