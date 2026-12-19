'use server';

import { deleteAuthor, deleteCategory, saveAuthor, saveCategory } from '@site-templates/blog-cms';
import type { AuthorInput, CategoryInput } from '@site-templates/blog-cms/schema';
import { revalidatePath } from 'next/cache';
import { allowOnly, requireBlog, requireWholeBlog } from '@/lib/session';

/* Authors and categories: saved from dialogs on their pages. */

const refresh = () => revalidatePath('/blog', 'layout');

/** Staff linked to an author can only edit that author (not add others); only admins change the linked login. */
export async function saveAuthorAction(input: AuthorInput, id?: string) {
  const { user, authorId } = await requireBlog();
  allowOnly(authorId, id);
  const result = await saveAuthor(input, { id, linkLogin: user.isAdmin });
  if (result.ok) refresh();
  return result;
}

/** Returns the reason when it can't be deleted (it has posts). */
export async function deleteAuthorAction(id: string) {
  await requireWholeBlog();
  const result = await deleteAuthor(id);
  if (!result.ok) return result.error;
  refresh();
}

/** Categories are shared by every author's posts, so not for staff limited to their own. */
export async function saveCategoryAction(input: CategoryInput, id?: string) {
  await requireWholeBlog();
  const result = await saveCategory(input, { id });
  if (result.ok) refresh();
  return result;
}

export async function deleteCategoryAction(id: string) {
  await requireWholeBlog();
  const result = await deleteCategory(id);
  if (!result.ok) return result.error;
  refresh();
}
