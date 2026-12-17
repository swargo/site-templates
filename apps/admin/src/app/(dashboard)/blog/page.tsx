import { Container, EmptyState } from '@swargo/design-system';
import { FilePenLineIcon } from '@swargo/design-system/icons/FilePenLineIcon';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Blog' };

// Placeholder: this section is built in a later phase (see README).
export default async function BlogAdminPage() {
  await requireUser();
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <EmptyState
        icon={FilePenLineIcon}
        headingLevel={1}
        title="Blog management is coming soon"
        description="Posts, categories and authors will be written and published here."
        bordered
      />
    </Container>
  );
}
