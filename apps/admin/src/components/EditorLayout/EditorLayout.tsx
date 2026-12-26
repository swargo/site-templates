import { SidebarLayout, type SidebarLayoutProps } from '@swargo/design-system';
import styles from './EditorLayout.module.css';

/** An editor's form with its settings beside it, sized to the admin page (no page gutter of its own). */
export function EditorLayout(props: Omit<SidebarLayoutProps, 'side' | 'className'>) {
  return <SidebarLayout side="end" className={styles.root} {...props} />;
}
