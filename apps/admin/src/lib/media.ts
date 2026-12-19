import 'server-only';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { asc, containsPattern, desc, eq, getDb, ilike, schema } from '@site-templates/db';
import { EXTENSIONS, type ImageType } from './media-types';

export * from './media-types';

/**
 * Where uploads go. "blob": Vercel Blob. Connecting a Blob store to the Vercel project sets
 * BLOB_STORE_ID, and the SDK signs in with the deployment's own Vercel identity (OIDC), so
 * there is no secret token to manage. "local": files in <repo>/.data/uploads, for
 * development without a Blob store.
 */
export function storageMode(): 'blob' | 'local' {
  if (process.env.BLOB_STORE_ID) return 'blob';
  if (process.env.VERCEL) {
    throw new Error('BLOB_STORE_ID is not set: connect a Blob store to this Vercel project (Storage tab).');
  }
  return 'local';
}

// ── Local (development) files ─────────────────────────────────────────────────────────

const TYPE_BY_EXTENSION = Object.fromEntries(Object.entries(EXTENSIONS).map(([type, ext]) => [ext, type])) as Record<string, ImageType>;

/** Local file names are generated server-side: a UUID and a known extension. */
const LOCAL_FILE_NAME = new RegExp(`^[0-9a-f-]{36}\\.(${Object.values(EXTENSIONS).join('|')})$`);

export const isLocalFileName = (name: string) => LOCAL_FILE_NAME.test(name);
export const newLocalFileName = (type: ImageType) => `${crypto.randomUUID()}.${EXTENSIONS[type]}`;
/** For names that passed isLocalFileName. */
export const localContentType = (name: string): ImageType => TYPE_BY_EXTENSION[name.split('.').pop()!]!;

/**
 * The file's path in <repo>/.data/uploads. The folder comes from next.config.ts, and the
 * turbopackIgnore hint stops Turbopack tracing the whole repo for this dynamic path.
 */
function localPath(name: string) {
  const dir = process.env.LOCAL_UPLOAD_DIR;
  if (!dir) throw new Error('LOCAL_UPLOAD_DIR is not set (see apps/admin/next.config.ts).');
  return join(/* turbopackIgnore: true */ dir, name);
}

export async function writeLocalFile(name: string, data: Buffer) {
  await mkdir(/* turbopackIgnore: true */ localPath(''), { recursive: true });
  await writeFile(localPath(name), data);
}

export const readLocalFile = (name: string) => readFile(localPath(name));
export const deleteLocalFile = (name: string) => unlink(localPath(name)).catch(() => {});

/** The media library's images for the photo pickers (products, posts, authors), newest first. */
export function listLibraryImages(limit = 200) {
  return getDb()
    .select({ id: schema.media.id, url: schema.media.url, alt: schema.media.alt })
    .from(schema.media)
    .orderBy(desc(schema.media.createdAt), asc(schema.media.id))
    .limit(limit);
}

/**
 * What still shows an image, as a message for the person deleting it, or undefined when
 * nothing does. Covers product photos, post covers, author photos and images placed in
 * post bodies (those are only links in the text, so the database wouldn't stop the delete).
 */
export async function mediaInUse(id: string): Promise<string | undefined> {
  const db = getDb();
  const { products, productImages, posts, authors, staff, media } = schema;
  const [item] = await db.select({ url: media.url }).from(media).where(eq(media.id, id));
  if (!item) return undefined;
  const [product, cover, author, person, inBody] = await Promise.all([
    db.select({ title: products.title }).from(productImages).innerJoin(products, eq(products.id, productImages.productId)).where(eq(productImages.mediaId, id)).limit(1),
    db.select({ title: posts.title }).from(posts).where(eq(posts.coverMediaId, id)).limit(1),
    db.select({ name: authors.name }).from(authors).where(eq(authors.avatarMediaId, id)).limit(1),
    db.select({ name: staff.name }).from(staff).where(eq(staff.photoMediaId, id)).limit(1),
    db.select({ title: posts.title }).from(posts).where(ilike(posts.body, containsPattern(item.url))).limit(1),
  ]);
  if (product[0]) return `${product[0].title} uses this image. Remove it from the product first.`;
  if (cover[0]) return `The post “${cover[0].title}” uses this as its cover. Choose another cover first.`;
  if (author[0]) return `This is ${author[0].name}’s author photo. Change their photo first.`;
  if (person[0]) return `This is ${person[0].name}’s staff photo. Change their photo under Booking › Staff first.`;
  if (inBody[0]) return `The post “${inBody[0].title}” shows this image. Remove it from the post first.`;
  return undefined;
}
