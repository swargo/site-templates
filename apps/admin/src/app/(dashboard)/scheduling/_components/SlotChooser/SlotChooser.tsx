'use client';

import { SlotPicker, type CalendarLimits } from '@site-templates/booking/slot-picker';
import { Text } from '@swargo/design-system';
import { useEffect, useState } from 'react';
import { calendarAction, slotsAction } from '../../actions';

interface Props {
  serviceId: string;
  /** Empty: anyone offering the service. */
  staffId: string;
  /** When moving a booking: its own time counts as free. */
  ignoreBookingId?: string;
  /** The chosen start (ISO), or ''. */
  value: string;
  onChange: (start: string) => void;
  error?: string;
}

/**
 * A date, then a free time on it (the staff member's, or anyone's): any free time from today, since
 * the business isn't held to flexible scheduling, notice or the booking window. Choosing
 * another service or person starts the date over.
 */
export function SlotChooser(props: Props) {
  return <Chooser key={`${props.serviceId}:${props.staffId}`} {...props} />;
}

function Chooser({ serviceId, staffId, ignoreBookingId, value, onChange, error }: Props) {
  const [calendar, setCalendar] = useState<CalendarLimits>();

  useEffect(() => {
    if (serviceId) calendarAction(serviceId, staffId).then((c) => setCalendar(c && { ...c, max: undefined }));
  }, [serviceId, staffId]);

  if (!serviceId) return <Text tone="muted">Choose a service first.</Text>;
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
