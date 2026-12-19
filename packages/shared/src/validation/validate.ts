import { z } from 'zod';

/**
 * First error message per field. Nested fields use their path: `variants.2.price`. An
 * error about a whole list or group sits on its own path (`variants`).
 */
export type FieldErrors<S extends z.ZodObject> = Partial<Record<(keyof z.input<S> & string) | `${string}.${string}`, string>>;

export type Validation<S extends z.ZodObject> =
  | { ok: true; data: z.output<S> }
  | { ok: false; errors: FieldErrors<S> };

/**
 * Checks a form (or plain values) against a schema. The same call works in a server action
 * and in the browser. A field missing from the form counts as empty.
 */
export function validate<S extends z.ZodObject>(schema: S, input: FormData | Record<string, unknown>): Validation<S> {
  const read = (key: string) => (input instanceof FormData ? input.get(key) : input[key]);
  const values = Object.fromEntries(Object.keys(schema.shape).map((key) => [key, read(key) ?? '']));
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.map(String).join('.');
    errors[key] ??= issue.message;
  }
  return { ok: false, errors: errors as FieldErrors<S> };
}

/** For server code with no form to show errors in: the checked data, or throws the first error. */
export function validateOrThrow<S extends z.ZodObject>(schema: S, input: FormData | Record<string, unknown>): z.output<S> {
  const result = validate(schema, input);
  if (!result.ok) throw new Error(Object.values(result.errors)[0]);
  return result.data;
}
