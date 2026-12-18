import { getDb, inArray, schema } from '@site-templates/db';
import { isUuid } from '@site-templates/shared/validation';
import { shopConfig } from './config';

/** What the browser sends: only ids and quantities. Prices never come from the browser. */
export interface CartInput {
  variantId: string;
  quantity: number;
}

/** A cart line priced from the database, with the copies an order line keeps. */
export interface PricedLine {
  variantId: string;
  productId: string;
  title: string;
  /** The chosen options, e.g. "Sage / M". */
  variantTitle?: string;
  sku?: string;
  imageUrl?: string;
  taxCode?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotal: number;
  /** Lines removed or reduced, as messages for the shopper. */
  changes: string[];
}

/**
 * Prices a cart from the database: unknown, inactive and sold-out variants are dropped,
 * and quantities are capped at what's in stock.
 */
export async function priceCart(input: CartInput[]): Promise<PricedCart> {
  const wanted = new Map<string, number>();
  for (const { variantId, quantity } of input) {
    const n = Math.floor(Number(quantity));
    // Carts come from the browser: ignore anything that isn't a real variant id.
    if (typeof variantId === 'string' && isUuid(variantId) && n >= 1) wanted.set(variantId, Math.min(shopConfig.maxQuantity, (wanted.get(variantId) ?? 0) + n));
  }
  if (wanted.size === 0) return { lines: [], subtotal: 0, changes: [] };

  const rows = await getDb().query.variants.findMany({
    where: inArray(schema.variants.id, [...wanted.keys()]),
    with: {
      product: { with: { images: { orderBy: (t, { asc }) => [asc(t.position)], limit: 1, with: { media: true } } } },
      optionValues: { with: { optionValue: { with: { option: true } } } },
    },
  });

  const lines: PricedLine[] = [];
  const changes: string[] = [];
  for (const [variantId, requested] of wanted) {
    const row = rows.find((r) => r.id === variantId);
    if (!row || row.product.status !== 'active') {
      changes.push('An item in your cart is no longer available and was removed.');
      continue;
    }
    const title = row.product.title;
    const variantTitle = row.optionValues
      .map((ov) => ov.optionValue)
      .sort((a, b) => a.option.position - b.option.position)
      .map((v) => v.label)
      .join(' / ');
    const name = variantTitle ? `${title} (${variantTitle})` : title;
    const quantity = row.trackStock ? Math.min(requested, row.stock) : requested;
    if (quantity < 1) {
      changes.push(`${name} is sold out and was removed.`);
      continue;
    }
    if (quantity < requested) changes.push(`Only ${quantity} of ${name} left, so your cart was updated.`);
    lines.push({
      variantId,
      productId: row.productId,
      title,
      variantTitle: variantTitle || undefined,
      sku: row.sku ?? undefined,
      imageUrl: row.product.images[0]?.media.url,
      taxCode: row.product.taxCode ?? undefined,
      unitPrice: row.price,
      quantity,
      lineTotal: row.price * quantity,
    });
  }
  return { lines, subtotal: lines.reduce((sum, l) => sum + l.lineTotal, 0), changes };
}
