import { BlogCard, CardGrid, Chip, Container, EmptyState, Heading, Pagination, Stack, Text } from '@swargo/design-system';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { cms } from '@/lib/cms';
import { cardDate } from '@/lib/dates';
import { blog } from '@/site.config';

interface PostListProps {
  title: string;
  description?: string;
  page: number;
  category?: string;
  author?: string;
  /** Shown above the list, e.g. the author's card on their page. */
  intro?: ReactNode;
  /** URL of page n of this list. */
  getHref: (page: number) => string;
}

/** A page of posts: the newest is featured on the first page of the home list. */
export async function PostList({ title, description, page, category, author, intro, getHref }: PostListProps) {
  const [{ posts, total }, categories] = await Promise.all([
    cms.listPosts({ page, perPage: blog.postsPerPage, category, author }),
    // Author pages don't show the category chips.
    author ? [] : cms.listCategories(),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / blog.postsPerPage));
  if (page > pageCount) notFound();

  const [first, ...rest] = posts;
  const featured = page === 1 && !category && !author ? first : undefined;
  const grid = featured ? rest : posts;

  return (
    <Container paddingBlock={{ smui: 8, lgui: 12 }}>
      <Stack gap={10}>
        <Stack gap={4}>
          <Heading level={1} size="4xl">
            {title}
          </Heading>
          {intro}
          {description && (
            <Text size="lg" tone="muted">
              {description}
            </Text>
          )}
          {!author && (
            <Stack as="nav" direction="row" gap={2} wrap aria-label="Categories">
              {categories.map((c) => (
                <Chip key={c.slug} href={`/categories/${c.slug}`} linkAs={Link} current={c.slug === category}>
                  {c.name}
                </Chip>
              ))}
            </Stack>
          )}
        </Stack>

        {posts.length === 0 && <EmptyState title="No posts yet" description="Check back soon." bordered />}

        {featured && (
          <BlogCard
            layout="featured"
            href={`/posts/${featured.slug}`}
            title={featured.title}
            excerpt={featured.excerpt}
            image={featured.cover}
            category={featured.category && { label: featured.category.name, href: `/categories/${featured.category.slug}` }}
            author={featured.author}
            date={featured.publishedAt}
            dateLabel={cardDate(featured.publishedAt)}
            readingTime={featured.readingTime ? `${featured.readingTime} min read` : undefined}
            headingLevel={2}
            linkAs={Link}
            imageAs={Image}
            imagePriority
          />
        )}

        {grid.length > 0 && (
          <CardGrid size="lg" label="Posts">
            {grid.map((post) => (
              <BlogCard
                key={post.slug}
                href={`/posts/${post.slug}`}
                title={post.title}
                excerpt={post.excerpt}
                image={post.cover}
                category={post.category && { label: post.category.name, href: `/categories/${post.category.slug}` }}
                author={post.author}
                date={post.publishedAt}
                dateLabel={cardDate(post.publishedAt)}
                readingTime={post.readingTime ? `${post.readingTime} min read` : undefined}
                headingLevel={2}
                linkAs={Link}
                imageAs={Image}
              />
            ))}
          </CardGrid>
        )}

        {pageCount > 1 && <Pagination page={page} pageCount={pageCount} getHref={getHref} linkAs={Link} />}
      </Stack>
    </Container>
  );
}
