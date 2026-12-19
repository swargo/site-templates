'use server';

import { deleteAuthor, deleteCategory, saveAuthor, saveCategory } from '@site-templates/blog-cms';
import type { AuthorInput, CategoryInput } from '@site-templates/blog-cms/schema';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/session';

/* Authors and categories: saved from dialogs on their pages. */

const refresh = () => revalidatePath('/blog', 'layout');

export async function saveAuthorAction(input: AuthorInput, id?: string) {
  await requireUser();
  const result = await saveAuthor(input, { id });
  if (result.ok) refresh();
  return result;
}

/** Returns the reason when it can't be deleted (it has posts). */
export async function deleteAuthorAction(id: string) {
  await requireUser();
  const result = await deleteAuthor(id);
  if (!result.ok) return result.error;
  refresh();
}

export async function saveCategoryAction(input: CategoryInput, id?: string) {
  await requireUser();
  const result = await saveCategory(input, { id });
  if (result.ok) refresh();
  return result;
}

export async function deleteCategoryAction(id: string) {
  await requireUser();
  const result = await deleteCategory(id);
  if (!result.ok) return result.error;
  refresh();
}
