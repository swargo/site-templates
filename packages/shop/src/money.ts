import { shopConfig } from './config';

/** Cents to the amount <Price> and Intl expect: 3850 → 38.5. */
export const fromCents = (cents: number) => cents / 100;

/** Cents as text, e.g. 3850 → "$38.50". For places <Price> can't go (notes, emails). */
export const formatMoney = (cents: number, currency = shopConfig.currency) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(fromCents(cents));
