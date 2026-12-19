import { headers } from 'next/headers';

/** The site's origin (https://acme.com) from the current request, for absolute links such as those in emails. */
export async function siteOrigin() {
  const h = await headers();
  return h.get('origin') ?? `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('x-forwarded-host') ?? h.get('host')}`;
}
