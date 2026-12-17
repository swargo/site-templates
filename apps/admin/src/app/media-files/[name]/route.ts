import { isLocalFileName, localContentType, readLocalFile } from '@/lib/media';

/** Serves images uploaded in local development (see api/media/local). Not used on Vercel. */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (process.env.VERCEL || !isLocalFileName(name)) return new Response('Not found', { status: 404 });
  try {
    return new Response(await readLocalFile(name), {
      headers: { 'Content-Type': localContentType(name), 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
