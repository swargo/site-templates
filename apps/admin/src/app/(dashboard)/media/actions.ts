'use server';

import { eq, getDb, isStillReferenced, schema } from '@site-templates/db';
import { del, head } from '@vercel/blob';
import { revalidatePath } from 'next/cache';
import { validateOrThrow } from '@site-templates/shared/validation';
import { altSchema, deleteLocalFile, isImageType, isLocalFileName, mediaInUse } from '@/lib/media';
import { requireUser } from '@/lib/session';

/** Records an image the browser uploaded to Vercel Blob. Checks it really is in our store. */
export async function saveBlobMedia(input: { url: string; alt: string; width?: number; height?: number }) {
  const user = await requireUser();
  const { alt } = validateOrThrow(altSchema, input);
  // head() uses this project's Blob token, so it only finds blobs in this client's store.
  const blob = await head(input.url);
  if (!isImageType(blob.contentType)) throw new Error('Not an image.');
  await getDb().insert(schema.media).values({
    url: blob.url,
    pathname: blob.pathname,
    alt,
    contentType: blob.contentType,
    size: blob.size,
    width: input.width || null,
    height: input.height || null,
    uploadedBy: user.id,
  });
  // No revalidatePath: the uploader refreshes the page once after a batch, not per image.
}

export async function updateAlt(id: string, alt: string) {
  await requireUser();
  const checked = validateOrThrow(altSchema, { alt });
  await getDb().update(schema.media).set({ alt: checked.alt }).where(eq(schema.media.id, id));
  revalidatePath('/media');
}

/**
 * Deletes the file as well as the record, so storage isn't paid for unused images.
 * Returns an error instead if a product, post or author still shows the image.
 */
export async function deleteMedia(id: string): Promise<{ error?: string }> {
  await requireUser();
  const error = await mediaInUse(id);
  if (error) return { error };
  let item;
  try {
    [item] = await getDb().delete(schema.media).where(eq(schema.media.id, id)).returning({ url: schema.media.url, pathname: schema.media.pathname });
  } catch (err) {
    // Something started using it since the check: the database refuses, so say what.
    if (isStillReferenced(err)) return { error: (await mediaInUse(id)) ?? 'Something is using this image now.' };
    throw err;
  }
  if (!item) return {};
  if (item.url.startsWith('https://')) await del(item.url);
  else if (isLocalFileName(item.pathname)) await deleteLocalFile(item.pathname);
  revalidatePath('/media');
  return {};
}
