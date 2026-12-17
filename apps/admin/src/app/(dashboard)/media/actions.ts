'use server';

import { eq, getDb, schema } from '@site-templates/db';
import { del, head } from '@vercel/blob';
import { revalidatePath } from 'next/cache';
import { validateOrThrow } from '@site-templates/shared/validation';
import { altSchema, deleteLocalFile, isImageType, isLocalFileName } from '@/lib/media';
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
  revalidatePath('/media');
}

export async function updateAlt(id: string, alt: string) {
  await requireUser();
  const checked = validateOrThrow(altSchema, { alt });
  await getDb().update(schema.media).set({ alt: checked.alt }).where(eq(schema.media.id, id));
  revalidatePath('/media');
}

/** Deletes the file as well as the record, so storage isn't paid for unused images. */
export async function deleteMedia(id: string) {
  await requireUser();
  const [item] = await getDb()
    .delete(schema.media)
    .where(eq(schema.media.id, id))
    .returning({ url: schema.media.url, pathname: schema.media.pathname });
  if (!item) return;
  if (item.url.startsWith('https://')) await del(item.url);
  else if (isLocalFileName(item.pathname)) await deleteLocalFile(item.pathname);
  revalidatePath('/media');
}
