import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Sends visitors without a session cookie to the login page. This is only a quick
 * first check; every page and action also verifies the session (lib/session.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/login' || pathname.startsWith('/api/auth')) return NextResponse.next();
  if (getSessionCookie(request)) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  return NextResponse.redirect(url);
}

// media-files: development uploads, public like Blob URLs (and fetched by next/image without cookies).
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|media-files/).*)'] };
