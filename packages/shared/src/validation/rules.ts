/**
 * This site's validation rules. Every form reads them, in the browser and on the server,
 * so a change here applies everywhere. Edit them per client; the defaults suit most sites.
 */
export const rules: Rules = {
  /** Sets the phone and postal code formats. */
  country: 'US',
  name: { maxLength: 100 },
  email: { maxLength: 254 },
  password: {
    minLength: 12,
    maxLength: 128,
    // Length protects best (current NIST advice), so these are off unless a client asks.
    requireLetter: false,
    requireNumber: false,
    requireSymbol: false,
  },
  /** Digits only: (555) 123-4567 is 10; international numbers allow up to 15. */
  phone: { minDigits: 10, maxDigits: 15 },
  /** One-line text: titles, image descriptions. */
  shortText: { maxLength: 250 },
  /** Messages and notes. */
  longText: { maxLength: 2000 },
  /** URL names, e.g. linen-shirt. */
  slug: { maxLength: 100 },
  /** The highest price that can be entered, in the shop's currency (not cents). */
  price: { max: 100_000 },
  /** The most of one thing that can be in stock. */
  stock: { max: 1_000_000 },
};

/** US and Canada get their own phone and postal formats; anything else is checked loosely. */
export type Country = 'US' | 'CA' | 'other';

export interface Rules {
  country: Country;
  name: { maxLength: number };
  email: { maxLength: number };
  password: {
    minLength: number;
    maxLength: number;
    requireLetter: boolean;
    requireNumber: boolean;
    requireSymbol: boolean;
  };
  phone: { minDigits: number; maxDigits: number };
  shortText: { maxLength: number };
  longText: { maxLength: number };
  slug: { maxLength: number };
  price: { max: number };
  stock: { max: number };
}
