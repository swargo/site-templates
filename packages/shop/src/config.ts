/**
 * Shop settings that live in code, per client. Shipping rates and ship-to countries are
 * edited in the admin instead (Shop → Settings).
 */
export const shopConfig = {
  /** ISO 4217 code. Set it before the first order: changing it later mixes currencies. */
  currency: 'USD',
  /** Most of one variant per order line. */
  maxQuantity: 99,
};
