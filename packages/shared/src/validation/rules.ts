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
}
