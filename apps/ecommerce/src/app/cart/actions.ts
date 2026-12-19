'use server';

import { hitLimit, type Limit } from '@site-templates/db/rate-limit';
import { createCheckout, type CartInput } from '@site-templates/shop';
import { clientIp } from '@site-templates/site-kit/request';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { basePath } from '@/base-path';

/**
 * Sends the cart to Stripe Checkout (prices and stock are checked again on the server),
 * or returns an error to show. Without a Stripe key during local development, goes to a
 * demo success page instead.
 */
/** Each checkout saves an order and opens a Stripe session: limited, so scripts can't pile them up. */
const PER_IP: Limit = { name: 'checkout-ip', max: 20, windowSeconds: 60 * 60 };

export async function startCheckout(lines: CartInput[]): Promise<{ error: string }> {
  if (!process.env.STRIPE_SECRET_KEY && process.env.NODE_ENV === 'development') redirect('/checkout/success?demo=1');
  if ((await hitLimit(PER_IP, await clientIp())).limited) return { error: 'Too many checkouts from here. Please wait a while, then try again.' };
  // Next checks a server action's Origin against the host, so it's the site's real address.
  const origin = (await headers()).get('origin');
  const result = await createCheckout(lines, `${origin}${basePath}`);
  if (result.error !== undefined) return { error: result.error };
  redirect(result.url);
}
