'use server';

import { createCheckout, type CartInput } from '@site-templates/shop';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { basePath } from '@/base-path';

/**
 * Sends the cart to Stripe Checkout (prices and stock are checked again on the server),
 * or returns an error to show. Without a Stripe key during local development, goes to a
 * demo success page instead.
 */
export async function startCheckout(lines: CartInput[]): Promise<{ error: string }> {
  if (!process.env.STRIPE_SECRET_KEY && process.env.NODE_ENV === 'development') redirect('/checkout/success?demo=1');
  // Next checks a server action's Origin against the host, so it's the site's real address.
  const origin = (await headers()).get('origin');
  const result = await createCheckout(lines, `${origin}${basePath}`);
  if (result.error !== undefined) return { error: result.error };
  redirect(result.url);
}
