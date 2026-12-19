import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { PostList } from '@/components/PostList';
import { cms } from '@/lib/cms';

const getCategory = cache((slug: string) => cms.getCategory(slug));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const category = await getCategory((await params).slug);
  return category ? { title: category.name, description: category.description } : {};
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  return (
    <PostList
      title={category.name}
      description={category.description}
      category={slug}
      page={page}
      getHref={(n) => (n === 1 ? `/categories/${slug}` : `/categories/${slug}?page=${n}`)}
    />
  );
}
