import { field, optional, z } from '@site-templates/shared/validation';

/** The "Your details" step. Safe in the browser, so the form checks what the server checks. */
export const bookingDetailsSchema = z.object({
  name: field.name,
  email: field.email,
  phone: optional(field.phone),
  notes: optional(field.longText),
});
