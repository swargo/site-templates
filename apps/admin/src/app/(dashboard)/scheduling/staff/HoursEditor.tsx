'use client';

import type { StaffHoursInput } from '@site-templates/booking/schema';
import { WEEK_FROM_MONDAY, WEEKDAYS } from '@site-templates/booking/format';
import { fromMinutes, toMinutes } from '@site-templates/booking/time';
import { Button, IconButton, Input, Stack, Text } from '@swargo/design-system';
import { XIcon } from '@swargo/design-system/icons/XIcon';
import type { FormErrors } from '@/components/useFormState';
import styles from './HoursEditor.module.css';

interface Props {
  hours: StaffHoursInput[];
  onChange: (hours: StaffHoursInput[]) => void;
  /** Errors keyed like "hours.2.end". */
  errors: FormErrors;
}

/** Working hours for each weekday: none (closed), or one or more stretches (a break between them). */
export function HoursEditor({ hours, onChange, errors }: Props) {
  const update = (index: number, patch: Partial<StaffHoursInput>) => onChange(hours.map((h, i) => (i === index ? { ...h, ...patch } : h)));
  const add = (weekday: number) => {
    const last = hours.filter((h) => h.weekday === weekday).at(-1);
    // A day opens 9 to 5. Another stretch starts an hour after the last ends (a break).
    const start = last ? addHours(last.end, 1) : '09:00';
    onChange([...hours, { weekday, start, end: last ? addHours(start, 4) : '17:00' }]);
  };

  return (
    <div className={styles.week}>
      {WEEK_FROM_MONDAY.map((day) => {
        const rows = hours.map((h, index) => ({ ...h, index })).filter((h) => h.weekday === day);
        return (
          <div key={day} className={styles.day}>
            <Text weight="medium" className={styles.name}>
              {WEEKDAYS[day]}
            </Text>
            <Stack gap={2}>
              {!rows.length && <Text tone="muted">Closed</Text>}
              {rows.map((h) => {
                const error = errors[`hours.${h.index}.start`] ?? errors[`hours.${h.index}.end`];
                return (
                  <Stack key={h.index} gap={1}>
                    <Stack direction="row" gap={2} align="center">
                      <Input
                        type="time"
                        size="sm"
                        value={h.start}
                        aria-label={`${WEEKDAYS[day]} from`}
                        invalid={Boolean(errors[`hours.${h.index}.start`])}
                        onChange={(e) => update(h.index, { start: e.target.value })}
                      />
                      <Text as="span">to</Text>
                      <Input
                        type="time"
                        size="sm"
                        value={h.end}
                        aria-label={`${WEEKDAYS[day]} until`}
                        invalid={Boolean(errors[`hours.${h.index}.end`])}
                        onChange={(e) => update(h.index, { end: e.target.value })}
                      />
                      <IconButton icon={XIcon} label={`Remove these ${WEEKDAYS[day]} hours`} variant="ghost" size="sm" onClick={() => onChange(hours.filter((_, i) => i !== h.index))} />
                    </Stack>
                    {error && (
                      <Text size="sm" tone="danger">
                        {error}
                      </Text>
                    )}
                  </Stack>
                );
              })}
            </Stack>
            <Button variant="ghost" size="sm" onClick={() => add(day)}>
              {rows.length ? 'Add hours' : 'Open'}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

/** "09:00" plus some hours, at most 23:59 (what a time input can show). */
const addHours = (time: string, hours: number) => fromMinutes(Math.min(toMinutes(time) + hours * 60, 24 * 60 - 1));
