import { schedule } from '@/schedule.config';

const dateTime = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: schedule.timeZone,
});

/** "Wednesday, December 16, 2026 at 9:30 AM" in the business's time zone. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const formatPrice = (amount: number) =>
  amount === 0 ? 'Free' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
