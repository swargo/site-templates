import { issueSignedToken } from '@vercel/blob';
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/lib/media';
import { getCurrentUser } from '@/lib/session';

const limits = { allowedContentTypes: IMAGE_TYPES, maximumSizeInBytes: MAX_IMAGE_BYTES };

/**
 * Lets the browser upload an image straight to Vercel Blob (bypassing the ~4.5 MB request
 * limit on Vercel functions): for signed-in admins, it returns a presigned URL that only
 * accepts an image of up to 10 MB at the one path the browser asked for, for ten minutes.
 * The upload is recorded in the database afterwards by saveBlobMedia().
 */
export async function POST(request: Request) {
  if (!(await getCurrentUser())) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  try {
    const body = (await request.json()) as HandleUploadPresignedBody;
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => ({
        token: await issueSignedToken({ pathname, operations: ['put'], validUntil: Date.now() + 10 * 60 * 1000, ...limits }),
        urlOptions: limits,
      }),
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Upload failed' }, { status: 400 });
  }
}
