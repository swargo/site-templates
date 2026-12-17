import { NextResponse, type NextRequest } from 'next/server';

/**
 * Protects the temporary /admin calendar with HTTP Basic auth: user "admin", password
 * ADMIN_PASSWORD. Without a password, it's open in development and closed in production.
 * Phase 4 moves bookings into the main admin and removes this.
 */
export function proxy(request: NextRequest) {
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
    if (u === 'admin' && rest.join(':') === password) return NextResponse.next();
  }
  return new NextResponse('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Admin"' },
  });
}

export const config = { matcher: ['/admin/:path*'] };
