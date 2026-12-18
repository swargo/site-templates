import { getPostForEdit, listAuthorOptions, listCategoryOptions } from '@site-templates/blog-cms';
import { isUuid } from '@site-templates/shared/validation';
import { Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/session';
import { PostEditor } from '../PostEditor';

export const metadata: Metadata = { title: 'Edit post' };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [post, authors, categories] = await Promise.all([getPostForEdit(id), listAuthorOptions(), listCategoryOptions()]);
  if (!post) notFound();
  return (
    <Stack gap={6}>
      <Heading level={1}>Edit post</Heading>
      {/* Keyed by save time: after a save, the editor starts again from what was stored. */}
      <PostEditor key={post.updatedAt.toISOString()} id={id} initial={post.values} cover={post.cover} authors={authors} categories={categories} />
    </Stack>
  );
}
