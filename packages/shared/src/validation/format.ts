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

/** Examples used in error messages, matching the site's country. */
export const examples = {
  phone: rules.country === 'other' ? '+44 20 7946 0958' : '(555) 123-4567',
  postalCode: POSTAL[rules.country].example,
};
