import { TextLink } from '@site-templates/site-kit/links';
import {
  AuthorCard,
  Breadcrumbs,
  Container,
  Heading,
  Media,
  Prose,
  SidebarLayout,
  Stack,
  TableOfContents,
  Text,
} from '@swargo/design-system';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cms } from '@/lib/cms';
import { withHeadingIds } from '@/lib/headings';

export const revalidate = 300;

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

export async function generateStaticParams() {
  const { posts } = await cms.listPosts({ page: 1, perPage: 50 });
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = await cms.getPost((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.excerpt,
    openGraph: { type: 'article', publishedTime: post.publishedAt, images: post.cover ? [post.cover.src] : undefined },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const post = await cms.getPost((await params).slug);
  if (!post) notFound();
  const { html, toc } = withHeadingIds(post.html);

  const article = (
    <Stack gap={8}>
      <Stack gap={4}>
        <Heading level={1} size="4xl">
          {post.title}
        </Heading>
        <Text tone="muted">
          <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>
          {post.author && (
            <>
              {' · '}
              <TextLink href={`/authors/${post.author.slug}`}>{post.author.name}</TextLink>
            </>
          )}
          {post.readingTime && <> · {post.readingTime} min read</>}
        </Text>
      </Stack>
      {post.cover && <Media src={post.cover.src} alt={post.cover.alt} ratio="16:9" rounded priority imageAs={Image} />}
      {/* The body is HTML written by the site's editors in the CMS. */}
      <Prose as="article" size="lg" dangerouslySetInnerHTML={{ __html: html }} />
      {post.author && (
        <AuthorCard
          eyebrow="Written by"
          name={post.author.name}
          avatar={post.author.avatar}
          role={post.author.role}
          bio={post.author.bio}
          href={`/authors/${post.author.slug}`}
          linkAs={Link}
        />
      )}
    </Stack>
  );

  return (
    <Container paddingBlock={{ smui: 6, lgui: 10 }}>
      <Stack gap={6}>
        <Breadcrumbs
          linkAs={Link}
          items={[
            ...(post.category ? [{ label: post.category.name, href: `/categories/${post.category.slug}` }] : []),
            { label: post.title },
          ]}
        />
        {toc.length > 1 ? (
          <SidebarLayout side="end" sticky sidebarLabel="On this page" sidebar={<TableOfContents items={toc} />}>
            {article}
          </SidebarLayout>
        ) : (
          article
        )}
      </Stack>
    </Container>
  );
}
