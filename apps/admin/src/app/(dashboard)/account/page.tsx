import { Card, Container, Heading, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import { accessLabel, requireUser } from '@/lib/session';
import { ChangePasswordForm } from './_components/ChangePasswordForm';

export const metadata: Metadata = { title: 'Your account' };

/** Every user's own page: who they're signed in as, what they can use, and their password. */
export default async function AccountPage() {
  const user = await requireUser();

  return (
    <Container width="narrow" paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Your account
        </Heading>
        <Card variant="filled">
          <Stack gap={1}>
            <Text weight="medium">
              {user.name} ({user.email})
            </Text>
            <Text tone="muted">
              {user.isAdmin ? 'Admin: you can use everything, including users and settings.' : `${accessLabel(user)}. An admin can change this under Users.`}
            </Text>
          </Stack>
        </Card>
        <ChangePasswordForm />
      </Stack>
    </Container>
  );
}
