import { AuthorCard, CardGrid, Container, Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { cms } from '@/lib/cms';

export const metadata: Metadata = { title: 'Authors' };
export const revalidate = 300;

export default async function AuthorsPage() {
  const authors = await cms.listAuthors();
  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Authors
        </Heading>
        <CardGrid size="lg" label="Authors">
          {authors.map((a) => (
            <AuthorCard
              key={a.slug}
              name={a.name}
              avatar={a.avatar}
              role={a.role}
              bio={a.bio}
              href={`/authors/${a.slug}`}
              linkAs={Link}
            />
          ))}
        </CardGrid>
      </Stack>
    </Container>
  );
}
