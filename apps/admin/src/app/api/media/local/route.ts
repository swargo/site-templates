import { getDb, schema } from '@site-templates/db';
import { NextResponse } from 'next/server';
import { basePath } from '@/base-path';
import {
  ALLOWED_TYPES_TEXT,
  altSchema,
  isImageType,
  MAX_IMAGE_BYTES,
  newLocalFileName,
  storageMode,
  TOO_BIG,
  writeLocalFile,
} from '@/lib/media';
import { validate } from '@site-templates/shared/validation';
import { getCurrentUser } from '@/lib/session';

/** Development-only uploads to <repo>/.data/uploads, used when no Blob store is connected. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  if (storageMode() !== 'local') return NextResponse.json({ error: 'Uploads go to Vercel Blob' }, { status: 400 });

  const form = await request.formData();
  const file = form.get('file');
  const checked = validate(altSchema, form);
  if (!checked.ok) return NextResponse.json({ error: checked.errors.alt }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: 'Choose an image.' }, { status: 400 });
  if (!isImageType(file.type)) return NextResponse.json({ error: `Use a ${ALLOWED_TYPES_TEXT} image.` }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: TOO_BIG }, { status: 400 });

  const name = newLocalFileName(file.type);
  await writeLocalFile(name, Buffer.from(await file.arrayBuffer()));

  const [row] = await getDb()
    .insert(schema.media)
    .values({
      url: `${basePath}/media-files/${name}`,
      pathname: name,
      alt: checked.data.alt,
      contentType: file.type,
      size: file.size,
      width: Number(form.get('width')) || null,
      height: Number(form.get('height')) || null,
      uploadedBy: user.id,
    })
    .returning();
  return NextResponse.json(row);
}
