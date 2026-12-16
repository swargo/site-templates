import { NextResponse, type NextRequest } from 'next/server';

/**
 * Protects /admin with HTTP Basic auth, using ADMIN_USER / ADMIN_PASSWORD from the
 * environment. This is a starting point for a template; swap in real auth (Auth.js,
 * Clerk, Supabase Auth…) when a client needs per-user accounts.
 *
 * Without ADMIN_PASSWORD, /admin is open in development and closed in production.
 */
export function proxy(request: NextRequest) {
  const user = process.env.ADMIN_USER ?? 'admin';
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    return process.env.NODE_ENV === 'production'
      ? new NextResponse('Admin is disabled: set ADMIN_PASSWORD.', { status: 503 })
      : NextResponse.next();
  }

  const header = request.headers.get('authorization') ?? '';
  const [scheme, encoded] = header.split(' ');
  if (scheme === 'Basic' && encoded) {
    const [u, ...rest] = atob(encoded).split(':');
    if (u === user && rest.join(':') === password) return NextResponse.next();
  }
  return new NextResponse('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Admin"' },
  });
}

export const config = { matcher: ['/admin/:path*'] };
