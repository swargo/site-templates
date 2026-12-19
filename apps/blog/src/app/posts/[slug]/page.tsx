import { TextLink } from '@site-templates/site-kit/links';
import {
  Alert,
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
import { cache } from 'react';
import { cms } from '@/lib/cms';
import { withHeadingIds } from '@/lib/headings';

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

interface Props {
  params: Promise<{ slug: string }>;
  /** preview: a signed token from the admin's Preview button, to show this post unpublished. */
  searchParams: Promise<{ preview?: string }>;
}

/** One read per request, shared by the metadata and the page. */
const getPost = cache((slug: string, previewToken?: string) => cms.getPost(slug, previewToken));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { post, preview } = await getPost((await params).slug, (await searchParams).preview);
  if (!post) return {};
  return {
    // Previews are for the admin only.
    ...(preview && { robots: { index: false, follow: false } }),
    title: post.seoTitle ?? post.title,
    description: post.seoDescription ?? post.excerpt,
    openGraph: { type: 'article', publishedTime: post.publishedAt, images: post.cover ? [post.cover.src] : undefined },
  };
}

export default async function PostPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { post, preview } = await getPost(slug, (await searchParams).preview);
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
          {` · ${post.readingTime} min read`}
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
        {preview && (
          <Alert tone="info" title="Preview">
            This is how the post will look once it’s live. The link works for an hour; anyone
            with it can see this page until then.{' '}
            <TextLink href={`/posts/${slug}`}>Exit preview</TextLink>
          </Alert>
        )}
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
