'use client';

import { SlotPicker, type CalendarLimits } from '@site-templates/booking/slot-picker';
import { Text } from '@swargo/design-system';
import { useEffect, useState } from 'react';
import { calendarAction, slotsAction } from '../../actions';

interface Props {
  serviceId: string;
  staffId: string;
  /** When moving a booking: its own time counts as free. */
  ignoreBookingId?: string;
  /** The chosen start (ISO), or ''. */
  value: string;
  onChange: (start: string) => void;
  error?: string;
}

/**
 * A date, then one of the staff member's free times on it: any free time from today, since
 * the business isn't held to flexible scheduling, notice or the booking window. Choosing
 * another service or person starts the date over.
 */
export function SlotChooser(props: Props) {
  return <Chooser key={`${props.serviceId}:${props.staffId}`} {...props} />;
}

function Chooser({ serviceId, staffId, ignoreBookingId, value, onChange, error }: Props) {
  const [calendar, setCalendar] = useState<CalendarLimits>();

  useEffect(() => {
    if (serviceId && staffId) calendarAction(serviceId, staffId).then((c) => setCalendar(c && { ...c, max: undefined }));
  }, [serviceId, staffId]);

  if (!serviceId || !staffId) return <Text tone="muted">Choose a service and a person first.</Text>;
  if (!calendar) return <Text tone="muted">Loading…</Text>;
  return (
    <SlotPicker
      calendar={calendar}
      loadSlots={(date) => slotsAction(serviceId, staffId, date, ignoreBookingId)}
      value={value}
      onChange={onChange}
      legend="Time"
      emptyMessage="No free times on this day."
      error={error}
    />
  );
}
