import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/media';
import { getCurrentUser } from '@/lib/session';

/**
 * Issues short-lived tokens so the browser can upload an image straight to Vercel Blob
 * (bypassing the ~4.5 MB request limit on Vercel functions). Signed-in admins only.
 * The upload is recorded in the database afterwards by saveBlobMedia().
 */
export async function POST(request: Request) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: IMAGE_TYPES,
        maximumSizeInBytes: MAX_IMAGE_BYTES,
        addRandomSuffix: true,
      }),
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Upload failed' }, { status: 400 });
  }
}
