const formatters = new Map<string, Intl.NumberFormat>();

/** Whether Intl knows this ISO 4217 currency code (USD, CAD…). */
export const isCurrency = (code: string) => Intl.supportedValuesOf('currency').includes(code);

/** Cents to the amount the design system's <Price> and Intl expect: 3850 → 38.5. */
export const fromCents = (cents: number) => cents / 100;

/** Cents as text, e.g. 3850 → "$38.50". For places <Price> can't go (notes, emails). */
export function formatMoney(cents: number, currency: string) {
  const code = currency.toUpperCase();
  let f = formatters.get(code);
  if (!f) formatters.set(code, (f = new Intl.NumberFormat('en-US', { style: 'currency', currency: code })));
  return f.format(fromCents(cents));
}
