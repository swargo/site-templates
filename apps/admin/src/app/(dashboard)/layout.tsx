import { FEATURES, getClient } from '@site-templates/site-kit';
import { TextLink } from '@site-templates/site-kit/links';
import { Button, Header, PageShell, Stack } from '@swargo/design-system';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireUser } from '@/lib/session';
import { signOut } from './actions';

/** Every admin page: signed-in users only, with sections for the client's features. */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  const client = getClient();

  return (
    <PageShell
      header={
        <Header
          logo={`${client.name} admin`}
          homeHref="/"
          linkAs={Link}
          links={[
            { label: 'Overview', href: '/' },
            ...client.features.map((f) => ({ label: FEATURES[f].label, href: `/${f}` })),
            { label: 'Media', href: '/media' },
            { label: 'Users', href: '/users' },
          ]}
          actions={
            <Stack direction="row" gap={4} align="center">
              {/* The public site is a different app: a full page load. */}
              <TextLink href="/" native>
                View site
              </TextLink>
              <form action={signOut}>
                <Button type="submit" variant="ghost" size="sm">
                  Sign out
                </Button>
              </form>
            </Stack>
          }
        />
      }
    >
      {children}
    </PageShell>
  );
}
