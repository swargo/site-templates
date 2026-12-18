import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth';
import { media } from './media';

/*
 * The shop's tables, in their own Postgres schema: shop.products, shop.orders, …
 *
 * Conventions:
 * - Money is whole cents (integer): 3800 is $38.00. Never floats.
 * - Times are timestamptz.
 * - Things referenced by orders are archived, not deleted; orders keep copies of what was
 *   bought, so editing or archiving a product never changes a past order.
 */
export const shop = pgSchema('shop');

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

// ── Catalog ────────────────────────────────────────────────────────────────────────

/** draft: hidden while being set up. active: on sale. archived: hidden, kept for past orders. */
export const productStatus = shop.enum('product_status', ['draft', 'active', 'archived']);

/** A product. Its prices and stock are on its variants. */
export const products = shop.table(
  'products',
  {
    id: id(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    status: productStatus('status').notNull().default('draft'),
    vendor: text('vendor'),
    /** A short label on the product card, e.g. "New". Sold out and sale are shown automatically. */
    badge: text('badge'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    /** Stripe Tax product tax code (e.g. txcd_30011000 for clothing). Empty: the account's default. */
    taxCode: text('tax_code'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('products_status_created_idx').on(t.status, t.createdAt)],
);

/** A choice shoppers make, e.g. Size. At most three per product. */
export const productOptions = shop.table(
  'product_options',
  {
    id: id(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [uniqueIndex('product_options_product_name_idx').on(t.productId, t.name)],
);

/** One value of an option, e.g. Large. */
export const optionValues = shop.table(
  'option_values',
  {
    id: id(),
    optionId: uuid('option_id')
      .notNull()
      .references(() => productOptions.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    /** A color for swatch pickers, e.g. #a8b8a0. */
    swatch: text('swatch'),
    position: integer('position').notNull().default(0),
  },
  (t) => [uniqueIndex('option_values_option_label_idx').on(t.optionId, t.label)],
);

/**
 * What's actually sold: one combination of option values, with its own price and stock.
 * Every product has at least one; a product without options has a single variant.
 */
export const variants = shop.table(
  'variants',
  {
    id: id(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku'),
    price: integer('price').notNull(),
    /** The original price, shown struck through when higher than price. */
    compareAtPrice: integer('compare_at_price'),
    /** How many can be sold. Only changed together with a stock_movements row. */
    stock: integer('stock').notNull().default(0),
    /** Off for things that never run out (made to order, digital). */
    trackStock: boolean('track_stock').notNull().default(true),
    position: integer('position').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('variants_product_idx').on(t.productId),
    uniqueIndex('variants_sku_idx').on(t.sku).where(sql`${t.sku} is not null`),
    check('variants_price_check', sql`${t.price} >= 0`),
    check('variants_stock_check', sql`${t.stock} >= 0 or not ${t.trackStock}`),
  ],
);

/** Which option values make up each variant (Sage + M). */
export const variantOptionValues = shop.table(
  'variant_option_values',
  {
    variantId: uuid('variant_id')
      .notNull()
      .references(() => variants.id, { onDelete: 'cascade' }),
    optionValueId: uuid('option_value_id')
      .notNull()
      .references(() => optionValues.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.variantId, t.optionValueId] }), index('variant_option_values_value_idx').on(t.optionValueId)],
);

/** Product photos, from the media library. A variant link shows that photo when the variant is chosen. */
export const productImages = shop.table(
  'product_images',
  {
    id: id(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'restrict' }),
    variantId: uuid('variant_id').references(() => variants.id, { onDelete: 'set null' }),
    position: integer('position').notNull().default(0),
  },
  (t) => [
    index('product_images_product_idx').on(t.productId, t.position),
    index('product_images_media_idx').on(t.mediaId),
    index('product_images_variant_idx').on(t.variantId),
  ],
);

// ── Inventory ──────────────────────────────────────────────────────────────────────

export const stockReason = shop.enum('stock_reason', ['order', 'restock', 'correction', 'refund']);

/** Every change to a variant's stock, so "why do we have 3?" always has an answer. */
export const stockMovements = shop.table(
  'stock_movements',
  {
    id: id(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => variants.id, { onDelete: 'cascade' }),
    /** Positive adds stock, negative removes it. */
    change: integer('change').notNull(),
    reason: stockReason('reason').notNull(),
    note: text('note'),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    /** The admin who made a manual change. */
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('stock_movements_variant_idx').on(t.variantId, t.createdAt), index('stock_movements_order_idx').on(t.orderId)],
);

// ── Settings ───────────────────────────────────────────────────────────────────────

/** Shipping choices shown at checkout (Stripe shows up to five). */
export const shippingRates = shop.table('shipping_rates', {
  id: id(),
  name: text('name').notNull(),
  amount: integer('amount').notNull(),
  /** Free when the subtotal is at least this much. */
  freeOver: integer('free_over'),
  minDays: integer('min_days'),
  maxDays: integer('max_days'),
  active: boolean('active').notNull().default(true),
  position: integer('position').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Store-wide shop settings: a single row (id is always 1). */
export const settings = shop.table(
  'settings',
  {
    id: integer('id').primaryKey().default(1),
    /** Countries shipped to, as ISO codes (US, CA, …). */
    shipToCountries: text('ship_to_countries').array().notNull().default(sql`'{US}'`),
    updatedAt: updatedAt(),
  },
  (t) => [check('settings_single_row', sql`${t.id} = 1`)],
);

// ── Orders ─────────────────────────────────────────────────────────────────────────

/** pending: at Stripe's checkout. expired: checkout abandoned. */
export const paymentStatus = shop.enum('payment_status', ['pending', 'paid', 'refunded', 'expired']);
export const fulfillmentStatus = shop.enum('fulfillment_status', ['unfulfilled', 'fulfilled']);

export interface ShippingAddress {
  name?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export const orders = shop.table(
  'orders',
  {
    id: id(),
    /** The order number customers see (#1001). */
    number: integer('number').notNull().unique().generatedAlwaysAsIdentity({ startWith: 1001 }),
    /** Stored lowercase, so a customers table can match orders to people later. */
    email: text('email'),
    name: text('name'),
    shippingAddress: jsonb('shipping_address').$type<ShippingAddress>(),
    currency: text('currency').notNull(),
    subtotal: integer('subtotal').notNull(),
    shipping: integer('shipping').notNull().default(0),
    tax: integer('tax').notNull().default(0),
    total: integer('total').notNull(),
    paymentStatus: paymentStatus('payment_status').notNull().default('pending'),
    fulfillmentStatus: fulfillmentStatus('fulfillment_status').notNull().default('unfulfilled'),
    trackingNumber: text('tracking_number'),
    /** Set when an admin needs to act, e.g. paid for stock that had sold out. */
    needsAttention: text('needs_attention'),
    stripeCheckoutSessionId: text('stripe_checkout_session_id').unique(),
    stripePaymentIntentId: text('stripe_payment_intent_id'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('orders_created_idx').on(t.createdAt),
    index('orders_email_idx').on(t.email),
    index('orders_status_idx').on(t.paymentStatus, t.fulfillmentStatus),
    // Refund webhooks find their order by payment.
    index('orders_payment_intent_idx').on(t.stripePaymentIntentId),
  ],
);

/** What was bought, copied at the time so later product edits don't change it. */
export const orderLines = shop.table(
  'order_lines',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').references(() => variants.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    /** The chosen options, e.g. "Sage / M". */
    variantTitle: text('variant_title'),
    sku: text('sku'),
    imageUrl: text('image_url'),
    unitPrice: integer('unit_price').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotal: integer('line_total').notNull(),
  },
  (t) => [
    index('order_lines_order_idx').on(t.orderId),
    index('order_lines_variant_idx').on(t.variantId),
    check('order_lines_quantity_check', sql`${t.quantity} > 0`),
  ],
);

/** Stripe events already handled. Stripe can send one twice; the second is ignored. */
export const stripeEvents = shop.table('stripe_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  createdAt: createdAt(),
});

// ── Relations (for db.query.products.findMany({ with: { variants: true } }) and the like) ──

export const productsRelations = relations(products, ({ many }) => ({
  options: many(productOptions),
  variants: many(variants),
  images: many(productImages),
}));
export const productOptionsRelations = relations(productOptions, ({ one, many }) => ({
  product: one(products, { fields: [productOptions.productId], references: [products.id] }),
  values: many(optionValues),
}));
export const optionValuesRelations = relations(optionValues, ({ one, many }) => ({
  option: one(productOptions, { fields: [optionValues.optionId], references: [productOptions.id] }),
  variants: many(variantOptionValues),
}));
export const variantsRelations = relations(variants, ({ one, many }) => ({
  product: one(products, { fields: [variants.productId], references: [products.id] }),
  optionValues: many(variantOptionValues),
}));
export const variantOptionValuesRelations = relations(variantOptionValues, ({ one }) => ({
  variant: one(variants, { fields: [variantOptionValues.variantId], references: [variants.id] }),
  optionValue: one(optionValues, { fields: [variantOptionValues.optionValueId], references: [optionValues.id] }),
}));
export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
  media: one(media, { fields: [productImages.mediaId], references: [media.id] }),
  variant: one(variants, { fields: [productImages.variantId], references: [variants.id] }),
}));
export const ordersRelations = relations(orders, ({ many }) => ({
  lines: many(orderLines),
}));
export const orderLinesRelations = relations(orderLines, ({ one }) => ({
  order: one(orders, { fields: [orderLines.orderId], references: [orders.id] }),
  variant: one(variants, { fields: [orderLines.variantId], references: [variants.id] }),
}));

export type Order = typeof orders.$inferSelect;
export type ShippingRate = typeof shippingRates.$inferSelect;
