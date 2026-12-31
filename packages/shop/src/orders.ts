import { and, containsPattern, count, desc, eq, getDb, ilike, inArray, isNotNull, or, pageCount, pageOffset, schema, sql, type SQL } from '@site-templates/db';
import type Stripe from 'stripe';
import { changeStock, type Executor } from './inventory';
import { formatMoney } from '@site-templates/shared/money';
import { getStripe, stripeDashboardUrl } from './stripe';

const { orders, orderLines, stripeEvents } = schema;

/** Paid, or nothing to pay (a free order): either way the order goes ahead. */
const isPaid = (session: Stripe.Checkout.Session) => session.payment_status === 'paid' || session.payment_status === 'no_payment_required';

/** Stripe fields hold an id or, when expanded, the object: the id either way. */
const stripeId = (value: string | { id: string } | null | undefined) => (typeof value === 'string' ? value : value?.id);

// ── Webhook ────────────────────────────────────────────────────────────────────────

/**
 * Handles a webhook call from Stripe: checks its signature, then applies the event once
 * (Stripe retries until it gets a 2xx, and may send an event more than once).
 * Everything for one event happens in one transaction: if anything fails, nothing is
 * saved and Stripe's retry starts over.
 */
export async function handleStripeWebhook(body: string, signature: string | null): Promise<{ status: number; message: string }> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return { status: 500, message: 'STRIPE_WEBHOOK_SECRET is not set.' };
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature ?? '', secret);
  } catch {
    return { status: 400, message: 'Invalid signature.' };
  }

  await getDb().transaction(async (tx) => {
    const [fresh] = await tx.insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing().returning();
    if (!fresh) return; // Already handled.

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        // Cards are paid on completion; slower methods (bank debits) later, by async_payment_succeeded.
        if (isPaid(event.data.object)) await markPaid(tx, event.data.object);
        break;
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed': {
        const orderId = event.data.object.metadata?.orderId;
        if (orderId) await tx.update(orders).set({ paymentStatus: 'expired' }).where(and(eq(orders.id, orderId), eq(orders.paymentStatus, 'pending')));
        break;
      }
      case 'charge.refunded': {
        const charge = event.data.object;
        const intent = stripeId(charge.payment_intent);
        if (!intent) break;
        if (charge.refunded) {
          await tx.update(orders).set({ paymentStatus: 'refunded' }).where(eq(orders.stripePaymentIntentId, intent));
        } else {
          const note = `Partly refunded in Stripe (${formatMoney(charge.amount_refunded, charge.currency)}).`;
          await tx.update(orders).set({ needsAttention: note }).where(eq(orders.stripePaymentIntentId, intent));
        }
        break;
      }
    }
  });
  return { status: 200, message: 'ok' };
}

/** A paid checkout: final amounts and address from Stripe, then stock reduced. */
async function markPaid(tx: Executor, session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId;
  if (!orderId) return;
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
  if (!order || order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') return;

  const shipping = session.collected_information?.shipping_details;
  const address: schema.ShippingAddress | null = shipping
    ? {
        name: shipping.name,
        line1: shipping.address.line1 ?? undefined,
        line2: shipping.address.line2 ?? undefined,
        city: shipping.address.city ?? undefined,
        state: shipping.address.state ?? undefined,
        postalCode: shipping.address.postal_code ?? undefined,
        country: shipping.address.country ?? undefined,
      }
    : null;

  // Stock: an order paid for items that sold out meanwhile is flagged, not lost.
  const lines = await tx.select().from(orderLines).where(eq(orderLines.orderId, orderId));
  const short: string[] = [];
  for (const line of lines) {
    if (!line.variantId) continue;
    const ok = await changeStock(tx, { variantId: line.variantId, change: -line.quantity, reason: 'order', orderId });
    if (!ok) short.push(line.variantTitle ? `${line.title} (${line.variantTitle})` : line.title);
  }

  await tx
    .update(orders)
    .set({
      paymentStatus: 'paid',
      paidAt: new Date(),
      email: session.customer_details?.email?.toLowerCase() ?? null,
      name: shipping?.name ?? session.customer_details?.name ?? null,
      shippingAddress: address,
      subtotal: session.amount_subtotal ?? order.subtotal,
      shipping: session.total_details?.amount_shipping ?? 0,
      tax: session.total_details?.amount_tax ?? 0,
      total: session.amount_total ?? order.total,
      stripePaymentIntentId: stripeId(session.payment_intent) ?? null,
      needsAttention: short.length ? `Paid, but out of stock: ${short.join(', ')}. Restock or refund in Stripe.` : null,
    })
    .where(eq(orders.id, orderId));
}

// ── Reading orders ─────────────────────────────────────────────────────────────────

/**
 * The order behind a Stripe Checkout, for the success page. Stripe sends the customer back
 * before its webhook arrives, so a paid checkout is recorded here too (the same markPaid,
 * safe to run twice): the page always shows the final amounts, and an order still gets
 * recorded if the webhook is late or misconfigured.
 */
export async function confirmCheckout(sessionId: string) {
  const find = () => getDb().query.orders.findFirst({ where: eq(orders.stripeCheckoutSessionId, sessionId), with: { lines: true } });
  const order = await find();
  if (order?.paymentStatus !== 'pending') return order;
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (!isPaid(session)) return order;
    await getDb().transaction((tx) => markPaid(tx, session));
    return await find();
  } catch (error) {
    console.error('Could not confirm the checkout with Stripe:', error);
    return order;
  }
}

const PAGE_SIZE = 25;
const FILTERS = {
  open: and(eq(orders.paymentStatus, 'paid'), eq(orders.fulfillmentStatus, 'unfulfilled')),
  fulfilled: eq(orders.fulfillmentStatus, 'fulfilled'),
  attention: isNotNull(orders.needsAttention),
  refunded: eq(orders.paymentStatus, 'refunded'),
  all: inArray(orders.paymentStatus, ['paid', 'refunded']),
} satisfies Record<string, SQL | undefined>;
export type OrderFilter = keyof typeof FILTERS;

/** Orders for the admin: paid ones by default (pending and expired checkouts are hidden). */
export async function listOrders({ q = '', filter = 'open', page = 1 }: { q?: string; filter?: OrderFilter; page?: number }) {
  const term = q.trim().replace(/^#/, '');
  const like = containsPattern(term);
  const where = and(
    FILTERS[filter],
    term
      ? /^\d{1,9}$/.test(term) // an order number (longer digit strings can't be one)
        ? eq(orders.number, Number(term))
        : or(ilike(orders.email, like), ilike(orders.name, like))
      : undefined,
  );
  const db = getDb();
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: orders.id,
        number: orders.number,
        name: orders.name,
        email: orders.email,
        total: orders.total,
        currency: orders.currency,
        paymentStatus: orders.paymentStatus,
        fulfillmentStatus: orders.fulfillmentStatus,
        needsAttention: orders.needsAttention,
        paidAt: orders.paidAt,
        createdAt: orders.createdAt,
        items: sql<number>`(select coalesce(sum(${orderLines.quantity}), 0) from ${orderLines} where ${orderLines}.order_id = ${orders}.id)`.mapWith(Number),
      })
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(PAGE_SIZE)
      .offset(pageOffset(page, PAGE_SIZE)),
    db.select({ n: count() }).from(orders).where(where),
  ]);
  return { rows, total: total?.n ?? 0, pageCount: pageCount(total?.n ?? 0, PAGE_SIZE) };
}

/** One order with its lines, for the admin, plus a link to its payment in Stripe. */
export async function getOrder(id: string) {
  const order = await getDb().query.orders.findFirst({ where: eq(orders.id, id), with: { lines: true } });
  if (!order) return undefined;
  return { ...order, stripeUrl: order.stripePaymentIntentId ? stripeDashboardUrl(`payments/${order.stripePaymentIntentId}`) : undefined };
}

/** Marks an order shipped (with an optional tracking number), or back to unfulfilled. */
export async function setFulfillment(id: string, { fulfilled, trackingNumber }: { fulfilled: boolean; trackingNumber?: string }) {
  await getDb()
    .update(orders)
    .set({ fulfillmentStatus: fulfilled ? 'fulfilled' : 'unfulfilled', trackingNumber: fulfilled ? trackingNumber || null : null })
    .where(eq(orders.id, id));
}

/** Clears an order's "needs attention" note once it's been dealt with. */
export async function resolveAttention(id: string) {
  await getDb().update(orders).set({ needsAttention: null }).where(eq(orders.id, id));
}
