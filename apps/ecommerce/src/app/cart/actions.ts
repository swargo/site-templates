'use server';

import { checkoutProvider, priceCart } from '@/lib/checkout';
import type { CartLine } from '@/lib/types';

export async function startCheckout(lines: Pick<CartLine, 'productId' | 'options' | 'quantity'>[]) {
  const order = await priceCart(lines);
  if (order.lines.length === 0) return { error: 'Your cart has no items that can be ordered.' };
  const { url } = await checkoutProvider.createCheckout(order);
  return { url };
}
