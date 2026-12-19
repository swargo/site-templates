import type { PostState } from '@site-templates/blog-cms/schema';
import type { BadgeTone } from '@swargo/design-system';

/** How each post state shows in the admin (list and editor). */
export const STATE_BADGE = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'warning' },
  published: { label: 'Published', tone: 'success' },
} satisfies Record<PostState, { label: string; tone: BadgeTone }>;
