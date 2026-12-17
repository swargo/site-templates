import { AuthorCard } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { PostList } from '@/components/PostList';
import { cms } from '@/lib/cms';

export const revalidate = 300;

// Metadata and the page both need the author: one fetch per request.
const getAuthor = cache((slug: string) => cms.getAuthor(slug));

export async function generateStaticParams() {
  return (await cms.listAuthors()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const author = await getAuthor((await params).slug);
  return author ? { title: author.name, description: author.bio } : {};
}

export default async function AuthorPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const author = await getAuthor(slug);
  if (!author) notFound();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  return (
    <PostList
      title={`Posts by ${author.name}`}
      author={slug}
      page={page}
      intro={<AuthorCard name={author.name} avatar={author.avatar} role={author.role} bio={author.bio} />}
      getHref={(n) => (n === 1 ? `/authors/${slug}` : `/authors/${slug}?page=${n}`)}
    />
  );
}
