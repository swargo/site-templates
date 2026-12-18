import { z } from 'zod';
import { examples, formatPhone, formatPostalCode, isPhone, isPostalCode, parseMoney } from './format';
import { rules } from './rules';

const tooLong = (max: number) => `Use ${max.toLocaleString('en-US')} characters or fewer.`;

/** Required one-line text, trimmed. */
export function requiredText(message: string, maxLength = rules.shortText.maxLength) {
  return z.string().trim().min(1, message).max(maxLength, tooLong(maxLength));
}

/** Numbers from code count too: 12 is read as "12". For z.preprocess. */
export const asText = (value: unknown) => (typeof value === 'number' ? String(value) : value);

/** A price typed in the shop's currency, stored as cents: "38.50" → 3850. */
export function money(message = 'Enter a price, like 38 or 38.50.') {
  const max = rules.price.max;
  return z.preprocess(
    asText,
    z
      .string()
      .trim()
      .min(1, message)
      .transform((value, ctx) => {
        const cents = parseMoney(value);
        if (cents === undefined) ctx.addIssue({ code: 'custom', message });
        else if (cents > max * 100) ctx.addIssue({ code: 'custom', message: `Use ${max.toLocaleString('en-US')} or less.` });
        return cents ?? 0;
      }),
  );
}

/** A whole number from min to max, e.g. stock. */
export function wholeNumber({ min = 0, max = rules.stock.max, message = 'Enter a whole number.' } = {}) {
  return z.preprocess(
    asText,
    z
      .string()
      .trim()
      .min(1, message)
      .regex(/^-?\d+$/, message)
      .transform(Number)
      .pipe(
        z
          .number()
          .min(min, `Use ${min.toLocaleString('en-US')} or more.`)
          .max(max, `Use ${max.toLocaleString('en-US')} or less.`),
      ),
  );
}

/** Text that may be left blank: an empty field becomes undefined. */
export function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional());
}

const { password } = rules;

const postalCodeMessage = {
  US: `Enter a ZIP code like ${examples.postalCode}.`,
  CA: `Enter a postal code like ${examples.postalCode}.`,
  other: 'Check the postal code.',
}[rules.country];

/** The password rules as a sentence, for the field's hint. */
export const passwordHint = [
  `At least ${password.minLength} characters`,
  password.requireLetter && 'a letter',
  password.requireNumber && 'a number',
  password.requireSymbol && 'a symbol',
]
  .filter(Boolean)
  .join(', ')
  .replace(/, ([^,]*)$/, ', and $1')
  .concat('.');

/** One schema per kind of field. Combine them per form with z.object({ ... }). */
export const field = {
  name: requiredText('Enter a name.', rules.name.maxLength),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Enter an email address.')
    .max(rules.email.maxLength, tooLong(rules.email.maxLength))
    .pipe(z.email('Enter an email address like name@example.com.')),

  /** Choosing a password: applies the password rules. */
  newPassword: z
    .string()
    .min(password.minLength, `Use at least ${password.minLength} characters.`)
    .max(password.maxLength, tooLong(password.maxLength))
    .refine((v) => !password.requireLetter || /\p{L}/u.test(v), 'Include at least one letter.')
    .refine((v) => !password.requireNumber || /\d/.test(v), 'Include at least one number.')
    .refine((v) => !password.requireSymbol || /[^\p{L}\d]/u.test(v), 'Include at least one symbol, like ! or #.'),

  /** Signing in: only checks something was typed, so older passwords still work. */
  password: z.string().min(1, 'Enter your password.'),

  /** Formatted as (555) 123-4567 for US and Canadian numbers. */
  phone: z
    .string()
    .trim()
    .min(1, 'Enter a phone number.')
    .refine(isPhone, `Enter a phone number like ${examples.phone}.`)
    .transform(formatPhone),

  /** ZIP code (US) or postal code, formatted as 12345-6789 or A1A 1A1. */
  postalCode: z
    .string()
    .trim()
    .min(1, rules.country === 'US' ? 'Enter a ZIP code.' : 'Enter a postal code.')
    .refine(isPostalCode, postalCodeMessage)
    .transform(formatPostalCode),

  /** Describes an image for people using screen readers. */
  altText: requiredText('Describe the image so people using screen readers know what it shows.'),

  /** Messages and notes. Wrap in optional() if it may be blank. */
  longText: requiredText('Enter a message.', rules.longText.maxLength),

  /** The name in a page's address, e.g. linen-shirt. Lowercase letters, numbers, hyphens. */
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Enter a URL name.')
    .max(rules.slug.maxLength, tooLong(rules.slug.maxLength))
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens, like linen-shirt.'),

  /** A price, stored in cents. For an optional one: optional(money()). */
  price: money(),

  /** How many are in stock. */
  stock: wholeNumber({ message: 'Enter how many are in stock, like 12.' }),
};
