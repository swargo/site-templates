/** Business rules for availability. All times are wall-clock times in `timeZone`. */
export const schedule = {
  timeZone: 'America/Denver',
  /** Opening hours per weekday (0 = Sunday). Days left out are closed. */
  hours: {
    1: { open: '09:00', close: '17:00' },
    2: { open: '09:00', close: '17:00' },
    3: { open: '09:00', close: '17:00' },
    4: { open: '09:00', close: '17:00' },
    5: { open: '09:00', close: '15:00' },
  } as Partial<Record<number, { open: string; close: string }>>,
  /** Minutes between possible start times. */
  slotInterval: 30,
  /** How far ahead clients can book, in days. */
  bookingWindowDays: 60,
  /** Minimum notice before a booking, in hours. */
  minNoticeHours: 12,
};
