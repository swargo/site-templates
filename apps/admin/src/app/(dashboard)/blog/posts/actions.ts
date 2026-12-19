'use server';

import { createPreviewToken, deletePost, getPostAuthorId, getPostSlug, savePost, type SavePostResult } from '@site-templates/blog-cms';
import type { PostInput } from '@site-templates/blog-cms/schema';
import { FEATURES } from '@site-templates/site-kit/features';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { allowOnly, requireBlog } from '@/lib/session';

/** Someone who can work on this post: anyone with the blog, unless they're staff linked to another author. */
async function requirePost(id: string) {
  const access = await requireBlog();
  if (access.authorId) allowOnly(access.authorId, await getPostAuthorId(id));
  return access;
}

/**
 * Creates a post (no id) or saves changes to one. The browser checked already; this checks
 * again. Staff linked to an author always write as that author.
 */
export async function savePostAction(input: PostInput, id?: string): Promise<SavePostResult> {
  const { authorId } = id ? await requirePost(id) : await requireBlog();
  const result = await savePost(authorId ? { ...input, authorId } : input, { id });
  if (result.ok) revalidatePath('/blog', 'layout');
  return result;
}

export async function deletePostAction(id: string) {
  await requirePost(id);
  await deletePost(id);
  revalidatePath('/blog', 'layout');
  redirect('/blog/posts');
}

/** A link that shows the saved post on the blog, as it will look, for the next hour. */
export async function previewUrlAction(id: string) {
  await requirePost(id);
  const slug = await getPostSlug(id);
  return `${FEATURES.blog.path}/posts/${slug}?preview=${encodeURIComponent(createPreviewToken(id))}`;
}
