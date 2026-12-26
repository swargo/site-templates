import { getPostForEdit, listAuthorOptions, listCategoryOptions } from '@site-templates/blog-cms';
import { isUuid } from '@site-templates/shared/validation';
import { Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/PageHeader';
import { allowOnly, onlyOwn, requireBlog } from '@/lib/session';
import { PostEditor } from '../_components/PostEditor';

export const metadata: Metadata = { title: 'Edit post' };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { authorId } = await requireBlog();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [post, allAuthors, categories] = await Promise.all([getPostForEdit(id), listAuthorOptions(), listCategoryOptions()]);
  if (!post) notFound();
  // Staff linked to an author open only that author's posts, and can't hand them to another.
  allowOnly(authorId, post.values.authorId);
  const authors = onlyOwn(allAuthors, authorId);
  return (
    <Stack gap={6}>
      <PageHeader parent={{ label: 'Posts', href: '/blog/posts' }} current={post.values.title || 'Untitled post'} title="Edit post" />
      {/* Keyed by save time: after a save, the editor starts again from what was stored. */}
      <PostEditor key={post.updatedAt.toISOString()} id={id} initial={post.values} cover={post.cover} authors={authors} categories={categories} />
    </Stack>
  );
}
