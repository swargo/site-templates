import { SidebarLayout, type SidebarLayoutProps } from '@swargo/design-system';

/** An editor's form with its settings beside it, inside the admin's own page width and gutter. */
export function EditorLayout(props: Omit<SidebarLayoutProps, 'side' | 'contained'>) {
  return <SidebarLayout side="end" contained={false} {...props} />;
}
