'use server';

import { createPreviewToken, deletePost, getPostSlug, savePost, type SavePostResult } from '@site-templates/blog-cms';
import type { PostInput } from '@site-templates/blog-cms/schema';
import { FEATURES } from '@site-templates/site-kit/features';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/session';

/** Creates a post (no id) or saves changes to one. The browser checked already; this checks again. */
export async function savePostAction(input: PostInput, id?: string): Promise<SavePostResult> {
  await requireUser();
  const result = await savePost(input, { id });
  if (result.ok) revalidatePath('/blog', 'layout');
  return result;
}

export async function deletePostAction(id: string) {
  await requireUser();
  await deletePost(id);
  revalidatePath('/blog', 'layout');
  redirect('/blog/posts');
}

/** A link that shows the saved post on the blog, as it will look, for the next hour. */
export async function previewUrlAction(id: string) {
  await requireUser();
  const slug = await getPostSlug(id);
  return `${FEATURES.blog.path}/posts/${slug}?preview=${encodeURIComponent(createPreviewToken(id))}`;
}
