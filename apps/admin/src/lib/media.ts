import 'server-only';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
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
