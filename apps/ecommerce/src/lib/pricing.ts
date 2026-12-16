import { store } from '@/store.config';

/** Shipping and total for a subtotal. Shared by the cart page and checkout. */
export function orderTotals(subtotal: number) {
  const shipping = subtotal === 0 || subtotal >= store.freeShippingThreshold ? 0 : store.flatShipping;
  return { subtotal, shipping, total: subtotal + shipping };
}
