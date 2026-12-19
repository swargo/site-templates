'use client';

import { Checkbox, Stack, Text } from '@swargo/design-system';
import styles from './CheckboxGroup.module.css';

interface Props {
  legend: string;
  options: { value: string; label: string }[];
  /** The checked values. */
  value: string[];
  onChange: (value: string[]) => void;
  /** Shown instead when there are no options. */
  empty?: string;
  /** Also submits the checked values under this name, for forms read as FormData. */
  name?: string;
}

/** Several checkboxes under one label (a fieldset), like "Offered by". */
export function CheckboxGroup({ legend, options, value, onChange, empty, name }: Props) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>
        <Text as="span" weight="medium">
          {legend}
        </Text>
      </legend>
      <Stack gap={2}>
        {options.length ? (
          options.map((o) => (
            <Checkbox
              key={o.value}
              label={o.label}
              name={name}
              value={o.value}
              checked={value.includes(o.value)}
              onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value))}
            />
          ))
        ) : (
          <Text tone="muted">{empty}</Text>
        )}
      </Stack>
    </fieldset>
  );
}
