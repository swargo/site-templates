import type { field } from './fields';
import { rules } from './rules';

/**
 * Attributes for each kind of input, matching the rules: spread them on <Input> (or, for
 * the password kinds, the design system's <PasswordInput>, which sets the type itself).
 * maxLength stops typing at the limit; type and inputMode pick the right phone keyboard.
 * The rest of the checking (and the messages) comes from useFormValidation.
 */
export const inputProps = {
  name: { maxLength: rules.name.maxLength },
  email: { type: 'email', maxLength: rules.email.maxLength, autoCapitalize: 'none', spellCheck: false },
  newPassword: { autoComplete: 'new-password', minLength: rules.password.minLength, maxLength: rules.password.maxLength },
  password: { autoComplete: 'current-password' },
  phone: { type: 'tel', inputMode: 'tel', maxLength: 25 },
  postalCode:
    rules.country === 'US'
      ? { inputMode: 'numeric', maxLength: 10, autoComplete: 'postal-code' }
      : { autoCapitalize: 'characters', maxLength: 10, autoComplete: 'postal-code' },
  altText: { maxLength: rules.shortText.maxLength },
  longText: { maxLength: rules.longText.maxLength },
  slug: { maxLength: rules.slug.maxLength, autoCapitalize: 'none', spellCheck: false },
  price: { inputMode: 'decimal' },
  stock: { inputMode: 'numeric' },
  // One entry per kind of field in fields.ts: a new field there fails typecheck until added here.
} as const satisfies Record<keyof typeof field, object>;
