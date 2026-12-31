import { eq, getDb, schema } from '@site-templates/db';
import type Stripe from 'stripe';
import { clientConfig } from '@site-templates/site-kit/config';
import { priceCart, type CartInput } from './pricing';
import { getShopSettings, listShippingRates } from './settings';
import { getStripe } from './stripe';

export type CheckoutResult = { url: string; error?: undefined } | { url?: undefined; error: string };

const businessDays = (value: number) => ({ unit: 'business_day' as const, value });

function shippingOption(rate: schema.ShippingRate, subtotal: number, currency: string): Stripe.Checkout.SessionCreateParams.ShippingOption {
  const free = rate.freeOver !== null && subtotal >= rate.freeOver;
  const { minDays: min, maxDays: max } = rate;
  return {
    shipping_rate_data: {
      type: 'fixed_amount',
      display_name: rate.name,
      fixed_amount: { amount: free ? 0 : rate.amount, currency },
      tax_behavior: 'exclusive',
      ...((min !== null || max !== null) && {
        delivery_estimate: {
          ...(min !== null && { minimum: businessDays(min) }),
          ...(max !== null && { maximum: businessDays(max) }),
        },
      }),
    },
  };
}

/**
 * Starts a Stripe Checkout for the browser's cart. Prices come from the database, never
 * the browser. A pending order is saved first (its id goes to Stripe); the webhook marks
 * it paid and reduces stock.
 *
 * @param shopUrl The shop's absolute URL, e.g. https://example.com/shop, for Stripe's redirects.
 */
export async function createCheckout(items: CartInput[], shopUrl: string): Promise<CheckoutResult> {
  const [cart, rates, settings] = await Promise.all([priceCart(items), listShippingRates(), getShopSettings()]);
  if (cart.lines.length === 0) return { error: cart.changes[0] ?? 'Your cart has no items that can be ordered.' };
  const currency = clientConfig.currency.toLowerCase();
  const db = getDb();

  const { orderId, orderNumber } = await db.transaction(async (tx) => {
    const [order] = await tx
      .insert(schema.orders)
      .values({ currency: clientConfig.currency, subtotal: cart.subtotal, total: cart.subtotal })
      .returning({ id: schema.orders.id, number: schema.orders.number });
    await tx.insert(schema.orderLines).values(
      cart.lines.map((l) => ({
        orderId: order!.id,
        variantId: l.variantId,
        title: l.title,
        variantTitle: l.variantTitle ?? null,
        sku: l.sku ?? null,
        imageUrl: l.imageUrl ?? null,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        lineTotal: l.lineTotal,
      })),
    );
    return { orderId: order!.id, orderNumber: order!.number };
  });

  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: 'payment',
        line_items: cart.lines.map((l) => ({
          quantity: l.quantity,
          price_data: {
            currency,
            unit_amount: l.unitPrice,
            tax_behavior: 'exclusive',
            product_data: {
              name: l.title,
              ...(l.variantTitle && { description: l.variantTitle }),
              // Stripe shows product photos only from public https addresses.
              ...(l.imageUrl?.startsWith('https://') && { images: [l.imageUrl] }),
              ...(l.taxCode && { tax_code: l.taxCode }),
              metadata: { variantId: l.variantId },
            },
          },
        })),
        automatic_tax: { enabled: true },
        shipping_address_collection: {
          allowed_countries: settings.shipToCountries as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[],
        },
        shipping_options: rates.map((r) => shippingOption(r, cart.subtotal, currency)),
        client_reference_id: orderId,
        metadata: { orderId, orderNumber: String(orderNumber) },
        // The description shows on the customer's receipt and in the Stripe dashboard.
        payment_intent_data: { description: `Order #${orderNumber}`, metadata: { orderId, orderNumber: String(orderNumber) } },
        success_url: `${shopUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${shopUrl}/cart`,
      },
      { idempotencyKey: `checkout-${orderId}` },
    );
    await db.update(schema.orders).set({ stripeCheckoutSessionId: session.id }).where(eq(schema.orders.id, orderId));
    if (!session.url) throw new Error('Stripe returned no checkout URL.');
    return { url: session.url };
  } catch (error) {
    await db.delete(schema.orders).where(eq(schema.orders.id, orderId));
    console.error('Stripe checkout failed:', error);
    return { error: 'Checkout isn’t available right now. Please try again in a moment.' };
  }
}
