import { headers } from 'next/headers';

/** The site's origin (https://acme.com) from the current request, for absolute links such as those in emails. */
export async function siteOrigin() {
  const h = await headers();
  return h.get('origin') ?? `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('x-forwarded-host') ?? h.get('host')}`;
}

/**
 * The visitor's IP address, for rate limits. On Vercel, x-real-ip and x-forwarded-for are
 * set by Vercel itself (a visitor can't fake them); locally it's usually ::1.
 */
export async function clientIp() {
  const h = await headers();
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}
