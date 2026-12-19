import { getClient } from '@site-templates/site-kit';
import { Card, CenteredLayout, Heading, PageShell, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/session';
import { LoginForm } from './_components/LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');
  return (
    <PageShell>
      <CenteredLayout width="narrow" fill>
        <Card variant="outlined">
          <Stack gap={6}>
            <Stack gap={2}>
              <Heading level={1} size="2xl">
                Sign in
              </Heading>
              <Text tone="muted">{getClient().name} admin</Text>
            </Stack>
            <LoginForm />
          </Stack>
        </Card>
      </CenteredLayout>
    </PageShell>
  );
}
