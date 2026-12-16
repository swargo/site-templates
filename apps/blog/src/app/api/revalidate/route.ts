import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Point the CMS's "entry published / updated / deleted" webhook here:
 *   POST https://<site>/api/revalidate?secret=<CMS_REVALIDATE_SECRET>
 * Pages then show the change right away instead of after `revalidate` seconds.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CMS_REVALIDATE_SECRET;
  if (!secret || request.nextUrl.searchParams.get('secret') !== secret) {
    return NextResponse.json({ revalidated: false, message: 'Invalid secret' }, { status: 401 });
  }
  revalidatePath('/', 'layout');
  return NextResponse.json({ revalidated: true });
}
