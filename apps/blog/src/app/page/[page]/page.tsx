import { notFound, redirect } from 'next/navigation';
import { PostList } from '@/components/PostList';
import { site } from '@/site.config';

export const revalidate = 300;

export default async function PostsPage({ params }: { params: Promise<{ page: string }> }) {
  const page = Number((await params).page);
  if (!Number.isInteger(page) || page < 1) notFound();
  if (page === 1) redirect('/');
  return <PostList title={site.name} page={page} getHref={(n) => (n === 1 ? '/' : `/page/${n}`)} />;
}
