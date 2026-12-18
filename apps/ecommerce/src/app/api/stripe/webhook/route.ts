import { handleStripeWebhook } from '@site-templates/shop';

/**
 * Stripe calls this when a checkout is paid, expires or is refunded. Set it up in the
 * Stripe dashboard (see docs/new-client.md); locally, use `stripe listen`.
 */
export async function POST(request: Request) {
  // The raw body: the signature check needs it exactly as sent.
  const { status, message } = await handleStripeWebhook(await request.text(), request.headers.get('stripe-signature'));
  return Response.json({ message }, { status });
}
