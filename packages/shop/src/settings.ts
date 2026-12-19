import { and, asc, count, eq, getDb, ne, schema, sql } from '@site-templates/db';
import { validate } from '@site-templates/shared/validation';
import { MAX_ACTIVE_SHIPPING_RATES, shippingRateSchema, shipToSchema } from './schema';

const { settings, shippingRates } = schema;

/** Store-wide shop settings (the single settings row, or the defaults before it's saved). */
export async function getShopSettings() {
  const [row] = await getDb().select().from(settings).where(eq(settings.id, 1));
  return { shipToCountries: row?.shipToCountries ?? ['US'] };
}

/** Shipping rates offered at checkout, in display order. */
export function listShippingRates({ activeOnly = true } = {}) {
  return getDb()
    .select()
    .from(shippingRates)
    .where(activeOnly ? eq(shippingRates.active, true) : undefined)
    .orderBy(asc(shippingRates.position), asc(shippingRates.createdAt));
}

/** Adds (no id) or updates a shipping rate from the admin's form. */
export async function saveShippingRate(input: FormData, id?: string) {
  const checked = validate(shippingRateSchema, input);
  if (!checked.ok) return { ok: false as const, errors: checked.errors };
  const { name, amount, freeOver, minDays, maxDays, active } = checked.data;
  const db = getDb();

  if (active) {
    const [others] = await db
      .select({ n: count() })
      .from(shippingRates)
      .where(and(eq(shippingRates.active, true), id ? ne(shippingRates.id, id) : undefined));
    if ((others?.n ?? 0) >= MAX_ACTIVE_SHIPPING_RATES) {
      return { ok: false as const, errors: { active: `Checkout can offer at most ${MAX_ACTIVE_SHIPPING_RATES} rates. Turn another off first.` } };
    }
  }
  const values = { name, amount, freeOver: freeOver ?? null, minDays: minDays ?? null, maxDays: maxDays ?? null, active };
  if (id) await db.update(shippingRates).set(values).where(eq(shippingRates.id, id));
  else {
    const [last] = await db.select({ max: sql<number>`coalesce(max(${shippingRates.position}), -1)`.mapWith(Number) }).from(shippingRates);
    await db.insert(shippingRates).values({ ...values, position: (last?.max ?? -1) + 1 });
  }
  return { ok: true as const };
}

export async function deleteShippingRate(id: string) {
  await getDb().delete(shippingRates).where(eq(shippingRates.id, id));
}

/** Saves the countries the shop ships to. */
export async function saveShipToCountries(input: FormData) {
  const checked = validate(shipToSchema, input);
  if (!checked.ok) return { ok: false as const, errors: checked.errors };
  const shipToCountries = checked.data.countries;
  await getDb().insert(settings).values({ id: 1, shipToCountries }).onConflictDoUpdate({ target: settings.id, set: { shipToCountries } });
  return { ok: true as const };
}
