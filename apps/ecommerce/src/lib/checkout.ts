import 'server-only';
import { catalog } from './catalog';
import { orderTotals } from './pricing';
import type { CartLine } from './types';

export interface PricedLine {
  productId: string;
  title: string;
  options: CartLine['options'];
  unitPrice: number;
  quantity: number;
}

/**
 * Hands the order to a payment provider and returns the URL to send the shopper to.
 * The template's demo provider just goes to the success page. To take payments,
 * implement CheckoutProvider for your provider (most offer a hosted checkout page
 * that fits this shape) and export it as `checkoutProvider`.
 */
export interface CheckoutProvider {
  createCheckout(order: { lines: PricedLine[]; subtotal: number; shipping: number; total: number }): Promise<{ url: string }>;
}

export const checkoutProvider: CheckoutProvider = {
  async createCheckout() {
    return { url: '/checkout/success?demo=1' };
  },
};

/**
 * Re-prices a cart from the catalog. The cart lives in the browser, so its prices and
 * quantities are never trusted.
 */
export async function priceCart(lines: Pick<CartLine, 'productId' | 'options' | 'quantity'>[]) {
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const product = await catalog.getById(line.productId);
    const quantity = Math.floor(Number(line.quantity));
    if (!product || product.soldOut || !(quantity >= 1 && quantity <= 99)) continue;
    priced.push({ productId: product.id, title: product.title, options: line.options, unitPrice: product.price, quantity });
  }
  const subtotal = priced.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  return { lines: priced, ...orderTotals(subtotal) };
}
