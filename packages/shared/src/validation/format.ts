import { rules } from './rules';

const digitsOf = (value: string) => value.replace(/\D/g, '');

/** US/Canada numbers as (555) 123-4567, with or without the leading 1. Others are kept as typed. */
export function formatPhone(value: string) {
  const digits = digitsOf(value);
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (rules.country !== 'other' && national.length === 10 && !value.trim().startsWith('+')) {
    return `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
  }
  return value.trim().replace(/\s+/g, ' ');
}

export function isPhone(value: string) {
  if (!/^\+?[\d\s().-]+$/.test(value.trim())) return false;
  const count = digitsOf(value).length;
  if (rules.country !== 'other' && !value.trim().startsWith('+')) {
    return count === 10 || (count === 11 && digitsOf(value).startsWith('1'));
  }
  return count >= rules.phone.minDigits && count <= rules.phone.maxDigits;
}

const POSTAL = {
  US: { pattern: /^\d{5}(-?\d{4})?$/, example: '12345' },
  CA: { pattern: /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/, example: 'A1A 1A1' },
  other: { pattern: /^[A-Z0-9][A-Z0-9 -]{1,8}[A-Z0-9]$/, example: '' },
} as const;

/** 12345-6789 (US), A1A 1A1 (Canada), otherwise uppercased. */
export function formatPostalCode(value: string) {
  const code = value.trim().toUpperCase().replace(/\s+/g, ' ');
  if (rules.country === 'US' && /^\d{9}$/.test(code)) return `${code.slice(0, 5)}-${code.slice(5)}`;
  if (rules.country === 'CA' && /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(code)) return `${code.slice(0, 3)} ${code.slice(3)}`;
  return code;
}

export const isPostalCode = (value: string) => POSTAL[rules.country].pattern.test(value.trim().toUpperCase());

/**
 * A typed amount in cents: "38", "38.5", "$1,234.56" → 3800, 3850, 123456. Exact (no
 * floating point), so prices never pick up rounding errors. Undefined if it isn't a price.
 */
export function parseMoney(value: string) {
  const match = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return undefined;
  const whole = Number(match[1]!.replaceAll(',', ''));
  return whole * 100 + Number((match[2] ?? '0').padEnd(2, '0'));
}

/** Cents as a plain amount for an input field: 3850 → "38.50", 3800 → "38". */
export const centsToInput = (cents: number) => (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));

/** A URL name from a title: "Linen Shirt (Sage)" → "linen-shirt-sage". */
export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, rules.slug.maxLength);

/** Examples used in error messages, matching the site's country. */
export const examples = {
  phone: rules.country === 'other' ? '+44 20 7946 0958' : '(555) 123-4567',
  postalCode: POSTAL[rules.country].example,
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Whether text is a database id (a UUID), e.g. before looking up a page's [id]. */
export const isUuid = (text: string) => uuidPattern.test(text);
