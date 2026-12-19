import { getDb, schema, sql } from '@site-templates/db';
import { FEATURES, type Feature } from '@site-templates/site-kit';
import { TextLink } from '@site-templates/site-kit/links';
import { Card, CardGrid, Container, Heading, Stack, Text } from '@swargo/design-system';
import { requireUser, usableAreas } from '@/lib/session';

const FEATURE_SUMMARY: Record<Feature, string> = {
  shop: 'Products, stock levels and orders.',
  blog: 'Posts, categories and authors.',
  scheduling: 'Bookings, services, staff and their hours.',
};

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export default async function OverviewPage() {
  const user = await requireUser();
  const db = getDb();
  const [[media], [users]] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(schema.media),
    // Only admins see the Users card.
    user.isAdmin ? db.select({ count: sql<number>`count(*)::int` }).from(schema.user) : [],
  ]);

  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Welcome, {user.name.split(' ')[0]}
        </Heading>
        <CardGrid size="md" label="Admin sections">
          {usableAreas(user).map((f) => (
            <Card key={f} variant="outlined" headingLevel={2} title={FEATURES[f].label} footer={<TextLink href={`/${f}`}>Manage {FEATURES[f].label.toLowerCase()}</TextLink>}>
              <Text>{FEATURE_SUMMARY[f]}</Text>
            </Card>
          ))}
          <Card variant="outlined" headingLevel={2} title="Media" footer={<TextLink href="/media">Open media library</TextLink>}>
            <Text>{plural(media?.count ?? 0, 'image', 'images')} uploaded.</Text>
          </Card>
          {user.isAdmin && (
            <Card variant="outlined" headingLevel={2} title="Users" footer={<TextLink href="/users">Manage users</TextLink>}>
              <Text>{plural(users?.count ?? 0, 'person', 'people')} can sign in.</Text>
            </Card>
          )}
        </CardGrid>
      </Stack>
    </Container>
  );
}
