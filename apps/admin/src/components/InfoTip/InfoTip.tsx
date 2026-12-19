'use client';

import { IconButton, Tooltip } from '@swargo/design-system';
import { InfoIcon } from '@swargo/design-system/icons/InfoIcon';
import type { ReactNode } from 'react';
import styles from './InfoTip.module.css';

interface Props {
  /** The label, also naming the icon for screen readers: "Price" becomes "About Price". */
  topic: string;
  /** The explanation, shown on hover and keyboard focus and read by screen readers. */
  children: ReactNode;
}

/** A label followed by an info icon, with a tooltip explaining it (e.g. a table header). */
export function InfoTip({ topic, children }: Props) {
  return (
    <span className={styles.label}>
      {topic}
      <Tooltip content={children}>
        <IconButton icon={InfoIcon} label={`About ${topic}`} variant="ghost" size="sm" className={styles.button} />
      </Tooltip>
    </span>
  );
}
