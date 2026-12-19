import { asText, field, money, optional, requiredText, rules, wholeNumber, z } from '@site-templates/shared/validation';

/*
 * Form rules for the admin's shop pages. No server code, so the browser checks with
 * exactly what the server actions check.
 */

export const PRODUCT_STATUSES = ['draft', 'active', 'archived'] as const;
export const MAX_OPTIONS = 3;
export const MAX_IMAGES = 20;
/** Each combination of option values is a variant: 3 options of 5 values would be 125. */
export const MAX_VARIANTS = 100;
/** Text lengths, shared with the editor's inputs (maxLength). */
export const LIMITS = { title: 120, label: 60, sku: 64, vendor: 100, badge: 30, seoTitle: 70, seoDescription: 300, note: 200 };

const uuid = z.uuid();
const short = (message: string, max: number = LIMITS.label) => requiredText(message, max);

const optionValue = z.object({
  id: optional(uuid),
  label: short('Enter a value, like Large.'),
  swatch: optional(z.string().trim().regex(/^#[0-9a-f]{6}$/i, 'Use a color like #a8b8a0.')),
});

const option = z.object({
  id: optional(uuid),
  name: short('Name the option, like Size.'),
  values: z.array(optionValue).min(1, 'Add at least one value.'),
});

const variant = z.object({
  id: optional(uuid),
  /** The option value labels, in option order. Empty for a product without options. */
  values: z.array(z.string()),
  sku: optional(short('Enter a SKU.', LIMITS.sku)),
  price: field.price,
  compareAtPrice: optional(money('Enter the original price, like 110.')),
  trackStock: z.boolean(),
  /** Starting stock for a new variant. Existing variants change stock with an adjustment (a reason is recorded). */
  stock: field.stock,
});

/** A variant's key: its option value labels, e.g. "Sage / M". Empty for a single variant. */
export const variantKey = (values: string[]) => values.join(' / ');

/** Every combination of option values, as label lists: [['Sage','S'], ['Sage','M'], …]. */
export function optionCombinations(options: { values: { label: string }[] }[]): string[][] {
  return options.reduce<string[][]>((combos, o) => combos.flatMap((c) => o.values.map((v) => [...c, v.label])), [[]]);
}

export const productSchema = z
  .object({
    title: short('Enter a title.', LIMITS.title),
    slug: field.slug,
    description: z.string().trim().max(rules.longText.maxLength * 5, 'That description is too long.'),
    status: z.enum(PRODUCT_STATUSES),
    vendor: optional(short('Enter a vendor.', LIMITS.vendor)),
    badge: optional(short('Enter a badge.', LIMITS.badge)),
    seoTitle: optional(short('Enter a search title.', LIMITS.seoTitle)),
    seoDescription: optional(short('Enter a search description.', LIMITS.seoDescription)),
    taxCode: optional(z.string().trim().regex(/^txcd_\d{8}$/, 'Use a Stripe tax code like txcd_99999999.')),
    options: z.array(option).max(MAX_OPTIONS, `Use at most ${MAX_OPTIONS} options.`),
    variants: z.array(variant).min(1, 'Add at least one variant.').max(MAX_VARIANTS, `Use at most ${MAX_VARIANTS} variants: remove some option values.`),
    imageIds: z.array(uuid).max(MAX_IMAGES, `Use at most ${MAX_IMAGES} photos.`),
  })
  .superRefine((product, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

    const names = new Set<string>();
    product.options.forEach((o, i) => {
      const name = o.name.toLowerCase();
      if (names.has(name)) issue(['options', i, 'name'], 'Each option needs a different name.');
      names.add(name);
      const labels = new Set<string>();
      o.values.forEach((v, j) => {
        if (labels.has(v.label.toLowerCase())) issue(['options', i, 'values', j, 'label'], 'Each value needs a different name.');
        labels.add(v.label.toLowerCase());
      });
    });

    // One variant per combination of option values, no more, no less.
    const expected = new Set(optionCombinations(product.options).map(variantKey));
    const seen = new Set<string>();
    product.variants.forEach((v, i) => {
      const key = variantKey(v.values);
      if (!expected.has(key) || seen.has(key)) issue(['variants', i], 'This variant doesn’t match the options.');
      seen.add(key);
    });
    if (seen.size !== expected.size) issue(['variants'], 'Every combination of options needs a variant.');

    const skus = new Set<string>();
    product.variants.forEach((v, i) => {
      if (v.compareAtPrice !== undefined && v.compareAtPrice <= v.price) {
        issue(['variants', i, 'compareAtPrice'], 'The original price should be higher than the price.');
      }
      if (v.sku) {
        if (skus.has(v.sku)) issue(['variants', i, 'sku'], 'Each variant needs a different SKU.');
        skus.add(v.sku);
      }
    });
  });

/** The product form's values, as typed (prices and stock as text). */
export type ProductInput = {
  title: string;
  slug: string;
  description: string;
  status: (typeof PRODUCT_STATUSES)[number];
  vendor?: string;
  badge?: string;
  seoTitle?: string;
  seoDescription?: string;
  taxCode?: string;
  options: { id?: string; name: string; values: { id?: string; label: string; swatch?: string }[] }[];
  variants: { id?: string; values: string[]; sku?: string; price: string; compareAtPrice?: string; trackStock: boolean; stock: string }[];
  imageIds: string[];
};

/** A manual stock change from the admin. */
export const stockAdjustmentSchema = z.object({
  variantId: uuid,
  change: z.preprocess(
    asText,
    z
      .string()
      .trim()
      .regex(/^[+-]?\d+$/, 'Enter a whole number, like 5 or -2.')
      .transform(Number)
      .refine((n) => n !== 0, 'Enter a change other than 0.'),
  ),
  reason: z.enum(['restock', 'correction']),
  note: optional(short('Enter a note.', LIMITS.note)),
});

// ── Settings ───────────────────────────────────────────────────────────────────────

/** Stripe Checkout shows at most this many shipping choices. */
export const MAX_ACTIVE_SHIPPING_RATES = 5;

const days = optional(wholeNumber({ max: 365, message: 'Enter a number of days, like 3.' }));
/** A checkbox in FormData: "on" when ticked, missing when not. */
const checkbox = z.preprocess((v) => v === true || v === 'on' || v === 'true', z.boolean());

export const shippingRateSchema = z
  .object({
    name: short('Name the rate, like Standard.'),
    amount: money('Enter a price, like 8 or 0 for free.'),
    freeOver: optional(money('Enter an order total, like 75.')),
    minDays: days,
    maxDays: days,
    active: checkbox,
  })
  .refine((r) => r.minDays === undefined || r.maxDays === undefined || r.maxDays >= r.minDays, {
    path: ['maxDays'],
    message: 'The longest time should be at least the shortest.',
  });

/**
 * Countries Stripe Checkout can ship to (`allowed_countries`), checked against Stripe's API:
 * ISO codes less a few it doesn't accept (US territories it files under US, sanctioned
 * countries), plus Kosovo (XK), Ascension (AC) and Tristan da Cunha (TA).
 */
const SHIPPABLE = new Set([
  'AC', 'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AT', 'AU', 'AW', 'AX', 'AZ', 'BA', 'BB',
  'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY',
  'BZ', 'CA', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN', 'CO', 'CR', 'CV', 'CW', 'CY', 'CZ', 'DE',
  'DJ', 'DK', 'DM', 'DO', 'DZ', 'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK', 'FO', 'FR', 'GA',
  'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT', 'GU', 'GW', 'GY',
  'HK', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP',
  'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT',
  'LU', 'LV', 'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MK', 'ML', 'MM', 'MN', 'MO', 'MQ', 'MR', 'MS', 'MT',
  'MU', 'MV', 'MW', 'MX', 'MY', 'MZ', 'NA', 'NC', 'NE', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ', 'OM',
  'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PN', 'PR', 'PS', 'PT', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU',
  'RW', 'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST',
  'SV', 'SX', 'SZ', 'TA', 'TC', 'TD', 'TF', 'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV',
  'TW', 'TZ', 'UA', 'UG', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VN', 'VU', 'WF', 'WS', 'XK', 'YE', 'YT',
  'ZA', 'ZM', 'ZW',
]);
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
/** The country's name for a code Stripe can ship to (US → United States), or undefined. */
export function countryName(code: string) {
  return SHIPPABLE.has(code) ? regionNames.of(code) : undefined;
}

export const shipToSchema = z.object({
  countries: z
    .string()
    .transform((text) => [...new Set(text.toUpperCase().split(/[\s,]+/).filter(Boolean))])
    .pipe(
      z
        .array(z.string())
        .min(1, 'Enter at least one country code, like US.')
        .superRefine((codes, ctx) => {
          const unknown = codes.filter((c) => !countryName(c));
          if (unknown.length) ctx.addIssue({ code: 'custom', message: `Can’t ship to ${unknown.join(', ')}. Use two-letter country codes, like US or CA.` });
        }),
    ),
});
