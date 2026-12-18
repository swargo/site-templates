import Stripe from 'stripe';

let client: Stripe | undefined;

/** The Stripe API client, created on first use from STRIPE_SECRET_KEY. */
export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set: add the Stripe secret key to the environment (see docs/new-client.md).');
  return (client ??= new Stripe(key));
}

/** Links into the Stripe dashboard (test-mode links for test keys). */
export function stripeDashboardUrl(path: string) {
  const test = process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') || process.env.STRIPE_SECRET_KEY?.startsWith('rk_test_');
  return `https://dashboard.stripe.com/${test ? 'test/' : ''}${path}`;
}
