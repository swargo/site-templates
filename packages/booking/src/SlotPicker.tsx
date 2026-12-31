'use client';

import { Calendar, Stack, TimeSlotPicker, type TimeSlot } from '@swargo/design-system';
import { useEffect, useEffectEvent, useState, useTransition } from 'react';
import { dateIn, weekday } from '@site-templates/shared/time';

export interface CalendarLimits {
  timeZone: string;
  /** Today, business time: the first date offered. */
  min: string;
  /** The last date offered. Leave out for no limit (the business booking). */
  max?: string;
  /** The weekdays anyone works (0 = Sunday); other days are greyed out. */
  openWeekdays: number[];
}

interface Props {
  calendar: CalendarLimits;
  /** The times on a date ('YYYY-MM-DD'): a server action. */
  loadSlots: (date: string) => Promise<TimeSlot[]>;
  /** The chosen start (ISO), or ''. */
  value: string;
  onChange: (start: string) => void;
  legend?: string;
  emptyMessage?: string;
  error?: string;
}

/**
 * A date, then a time on it. Used by the booking flow, the customer's reschedule and the
 * admin. Opens on the chosen time's date, so stepping back to it keeps the choice.
 */
export function SlotPicker({ calendar, loadSlots, value, onChange, legend = 'Choose a time', emptyMessage = 'No times on this day. Try another date.', error }: Props) {
  const [date, setDate] = useState<string | null>(() => (value ? dateIn(new Date(value), calendar.timeZone) : null));
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, startLoading] = useTransition();

  // loadSlots is a new function each render: only a new date loads times.
  const load = useEffectEvent((d: string, isCurrent: () => boolean) =>
    startLoading(async () => {
      const loaded = await loadSlots(d);
      // Clicking dates quickly: an earlier date's answer can arrive last. Keep only the shown date's.
      if (isCurrent()) setSlots(loaded);
    }),
  );
  useEffect(() => {
    if (!date) return;
    let current = true;
    load(date, () => current);
    return () => {
      current = false;
    };
  }, [date]);

  return (
    <Stack gap={4}>
      <Calendar
        value={date}
        onChange={(d) => {
          setDate(d);
          onChange('');
        }}
        today={calendar.min}
        defaultMonth={(date ?? calendar.min).slice(0, 7)}
        min={calendar.min}
        max={calendar.max}
        isDateDisabled={(d) => !calendar.openWeekdays.includes(weekday(d))}
      />
      {date && (
        <TimeSlotPicker
          legend={legend}
          name="start"
          slots={loading ? [] : slots}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          timeZone={calendar.timeZone}
          error={error}
          emptyMessage={loading ? 'Loading times…' : emptyMessage}
        />
      )}
    </Stack>
  );
}
