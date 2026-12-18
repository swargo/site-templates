import { and, asc, containsPattern, count, desc, eq, exists, getDb, ilike, inArray, or, schema, sql, type PgColumn } from '@site-templates/db';
import { centsToInput, validate, type FieldErrors } from '@site-templates/shared/validation';
import { changeStock, type Executor } from './inventory';
import { productSchema, stockAdjustmentSchema, variantKey, type ProductInput } from './schema';

/*
 * The admin's product management. Callers check the admin is signed in first.
 */

const { products, variants, productOptions, optionValues, variantOptionValues, productImages, orderLines } = schema;

const PAGE_SIZE = 25;
type Status = (typeof schema.productStatus.enumValues)[number];

/** Products for the admin list: search by title, URL name or SKU; filter by status. */
export async function listAdminProducts({ q = '', status, page = 1 }: { q?: string; status?: Status; page?: number }) {
  const db = getDb();
  const term = q.trim() && containsPattern(q.trim());
  const where = and(
    status ? eq(products.status, status) : undefined,
    term
      ? or(
          ilike(products.title, term),
          ilike(products.slug, term),
          exists(db.select().from(variants).where(and(eq(variants.productId, products.id), ilike(variants.sku, term)))),
        )
      : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: products.id,
        title: products.title,
        slug: products.slug,
        status: products.status,
        updatedAt: products.updatedAt,
        variantCount: count(variants.id),
        minPrice: sql<number>`min(${variants.price})`.mapWith(Number),
        maxPrice: sql<number>`max(${variants.price})`.mapWith(Number),
        /** Units in stock across variants that track stock (null if none do). */
        stock: sql<number | null>`sum(${variants.stock}) filter (where ${variants.trackStock})`.mapWith((v) => (v === null ? null : Number(v))),
        imageUrl: sql<string | null>`(select m.url from ${productImages} pi join ${schema.media} m on m.id = pi.media_id
          where pi.product_id = ${products}.id order by pi.position limit 1)`,
      })
      .from(products)
      .leftJoin(variants, eq(variants.productId, products.id))
      .where(where)
      .groupBy(products.id)
      .orderBy(desc(products.updatedAt))
      .limit(PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(products).where(where),
  ]);
  return { rows, total: total?.n ?? 0, pageCount: Math.max(1, Math.ceil((total?.n ?? 0) / PAGE_SIZE)) };
}

/** A product as the edit form needs it (prices as typed text), plus its current stock. */
export async function getProductForEdit(id: string) {
  const row = await getDb().query.products.findFirst({
    where: eq(products.id, id),
    with: {
      options: { orderBy: (t, { asc }) => [asc(t.position)], with: { values: { orderBy: (t, { asc }) => [asc(t.position)] } } },
      variants: { orderBy: (t, { asc }) => [asc(t.position)], with: { optionValues: { with: { optionValue: true } } } },
      images: { orderBy: (t, { asc }) => [asc(t.position)], with: { media: true } },
    },
  });
  if (!row) return undefined;
  const optionIndex = new Map(row.options.map((o, i) => [o.id, i]));
  const input: ProductInput = {
    title: row.title,
    slug: row.slug,
    description: row.description,
    status: row.status,
    vendor: row.vendor ?? '',
    badge: row.badge ?? '',
    seoTitle: row.seoTitle ?? '',
    seoDescription: row.seoDescription ?? '',
    taxCode: row.taxCode ?? '',
    options: row.options.map((o) => ({
      id: o.id,
      name: o.name,
      values: o.values.map((v) => ({ id: v.id, label: v.label, swatch: v.swatch ?? '' })),
    })),
    variants: row.variants.map((v) => ({
      id: v.id,
      values: v.optionValues
        .map((ov) => ov.optionValue)
        .sort((a, b) => (optionIndex.get(a.optionId) ?? 0) - (optionIndex.get(b.optionId) ?? 0))
        .map((ov) => ov.label),
      sku: v.sku ?? '',
      price: centsToInput(v.price),
      compareAtPrice: v.compareAtPrice === null ? '' : centsToInput(v.compareAtPrice),
      trackStock: v.trackStock,
      stock: String(v.stock),
    })),
    imageIds: row.images.map((i) => i.mediaId),
  };
  return {
    id: row.id,
    updatedAt: row.updatedAt,
    input,
    images: row.images.map((i) => ({ id: i.mediaId, url: i.media.url, alt: i.media.alt })),
  };
}

type ProductErrors = FieldErrors<typeof productSchema>;
export type SaveProductResult = { ok: true; id: string } | { ok: false; errors: ProductErrors };

/** Postgres's unique-violation error, with the constraint it hit. */
function uniqueViolation(error: unknown) {
  const e = (error as { cause?: { code?: string; constraint?: string } }).cause ?? (error as { code?: string; constraint?: string });
  return e?.code === '23505' ? (e.constraint ?? '') : undefined;
}

/** Deletes a parent's rows whose ids aren't in `incoming`, and returns the ids that stay. */
async function keepOnly(
  tx: Executor,
  table: typeof productOptions | typeof optionValues | typeof variants,
  parentColumn: PgColumn,
  parentId: string,
  incoming: (string | undefined)[],
) {
  const own = await tx.select({ id: table.id }).from(table).where(eq(parentColumn, parentId));
  const stale = own.map((r) => r.id).filter((rowId) => !incoming.includes(rowId));
  if (stale.length) await tx.delete(table).where(inArray(table.id, stale));
  return new Set(own.map((r) => r.id).filter((rowId) => incoming.includes(rowId)));
}

/**
 * Creates (no id) or updates a product with its options, variants and photos, in one
 * transaction. New variants get their starting stock as a restock; existing variants'
 * stock is left alone (it changes through adjustStock, with a reason).
 */
export async function saveProduct(input: unknown, { id, userId }: { id?: string; userId: string }): Promise<SaveProductResult> {
  const checked = validate(productSchema, (input ?? {}) as Record<string, unknown>);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const data = checked.data;
  const fields = {
    title: data.title,
    slug: data.slug,
    description: data.description,
    status: data.status,
    vendor: data.vendor ?? null,
    badge: data.badge ?? null,
    seoTitle: data.seoTitle ?? null,
    seoDescription: data.seoDescription ?? null,
    taxCode: data.taxCode ?? null,
  };

  try {
    const productId = await getDb().transaction(async (tx) => {
      const pid = id
        ? (await tx.update(products).set(fields).where(eq(products.id, id)).returning({ id: products.id }))[0]?.id
        : (await tx.insert(products).values(fields).returning({ id: products.id }))[0]!.id;
      if (!pid) throw new Error('That product no longer exists.');

      // Options and their values: update what's kept, add what's new, delete the rest.
      const keptOptions = await keepOnly(tx, productOptions, productOptions.productId, pid, data.options.map((o) => o.id));
      /** Per option, in order: value label → value id. */
      const valueIds: Map<string, string>[] = [];
      for (const [position, option] of data.options.entries()) {
        let optionId = option.id && keptOptions.has(option.id) ? option.id : undefined;
        if (optionId) await tx.update(productOptions).set({ name: option.name, position }).where(eq(productOptions.id, optionId));
        else optionId = (await tx.insert(productOptions).values({ productId: pid, name: option.name, position }).returning())[0]!.id;

        const keptValues = await keepOnly(tx, optionValues, optionValues.optionId, optionId, option.values.map((v) => v.id));
        // Labels are unique per option: move kept ones aside first, so renames can swap names.
        if (keptValues.size) {
          await tx
            .update(optionValues)
            .set({ label: sql`'(renaming ' || ${optionValues.id} || ')'` })
            .where(inArray(optionValues.id, [...keptValues]));
        }
        const map = new Map<string, string>();
        for (const [i, value] of option.values.entries()) {
          const set = { label: value.label, swatch: value.swatch ?? null, position: i };
          let valueId = value.id && keptValues.has(value.id) ? value.id : undefined;
          if (valueId) await tx.update(optionValues).set(set).where(eq(optionValues.id, valueId));
          else valueId = (await tx.insert(optionValues).values({ optionId, ...set }).returning())[0]!.id;
          map.set(value.label, valueId);
        }
        valueIds.push(map);
      }

      // Variants: same approach. A deleted variant's past order lines keep their copies.
      const keptVariants = await keepOnly(tx, variants, variants.productId, pid, data.variants.map((v) => v.id));
      if (keptVariants.size) {
        // SKUs are unique: clear kept ones first so they can move between variants. Option links are rewritten below.
        await tx.update(variants).set({ sku: null }).where(inArray(variants.id, [...keptVariants]));
        await tx.delete(variantOptionValues).where(inArray(variantOptionValues.variantId, [...keptVariants]));
      }
      const links: { variantId: string; optionValueId: string }[] = [];
      for (const [position, variant] of data.variants.entries()) {
        const set = { sku: variant.sku ?? null, price: variant.price, compareAtPrice: variant.compareAtPrice ?? null, trackStock: variant.trackStock, position };
        let variantId = variant.id && keptVariants.has(variant.id) ? variant.id : undefined;
        if (variantId) await tx.update(variants).set(set).where(eq(variants.id, variantId));
        else {
          variantId = (await tx.insert(variants).values({ productId: pid, ...set, stock: 0 }).returning())[0]!.id;
          if (variant.stock > 0) await changeStock(tx, { variantId, change: variant.stock, reason: 'restock', note: 'Starting stock', userId });
        }
        for (const [i, label] of variant.values.entries()) links.push({ variantId, optionValueId: valueIds[i]!.get(label)! });
      }
      if (links.length) await tx.insert(variantOptionValues).values(links);

      // Photos, in the order given.
      await tx.delete(productImages).where(eq(productImages.productId, pid));
      if (data.imageIds.length) {
        await tx.insert(productImages).values(data.imageIds.map((mediaId, position) => ({ productId: pid, mediaId, position })));
      }
      return pid;
    });
    return { ok: true, id: productId };
  } catch (error) {
    const constraint = uniqueViolation(error);
    if (constraint === 'products_slug_unique') return { ok: false, errors: { slug: 'Another product already uses this URL name.' } };
    if (constraint === 'variants_sku_idx') return { ok: false, errors: { variants: 'A SKU here is already used by another product.' } };
    throw error;
  }
}

/** Deletes a product that's never been ordered. Ordered products are archived instead. */
export async function deleteProduct(id: string) {
  const db = getDb();
  const [ordered] = await db
    .select({ n: count() })
    .from(orderLines)
    .innerJoin(variants, eq(variants.id, orderLines.variantId))
    .where(eq(variants.productId, id));
  if (ordered?.n) return { ok: false as const, error: 'This product has been ordered, so it can’t be deleted. Archive it instead.' };
  await db.delete(products).where(eq(products.id, id));
  return { ok: true as const };
}

/** A manual stock change with a reason (restock or correction). */
export async function adjustStock(input: unknown, userId: string) {
  const checked = validate(stockAdjustmentSchema, (input ?? {}) as Record<string, unknown>);
  if (!checked.ok) return { ok: false as const, errors: checked.errors };
  const { variantId, change, reason, note } = checked.data;
  const done = await getDb().transaction((tx) => changeStock(tx, { variantId, change, reason, note, userId }));
  if (!done) return { ok: false as const, errors: { change: 'There isn’t that much in stock to remove.' } };
  return { ok: true as const };
}

/** Recent stock changes for a product's variants, newest first. */
export function listStockMovements(productId: string, limit = 20) {
  const m = schema.stockMovements;
  return getDb()
    .select({
      id: m.id,
      variantId: m.variantId,
      change: m.change,
      reason: m.reason,
      note: m.note,
      createdAt: m.createdAt,
      userName: schema.user.name,
      orderNumber: schema.orders.number,
    })
    .from(m)
    .innerJoin(variants, eq(variants.id, m.variantId))
    .leftJoin(schema.user, eq(schema.user.id, m.userId))
    .leftJoin(schema.orders, eq(schema.orders.id, m.orderId))
    .where(eq(variants.productId, productId))
    .orderBy(desc(m.createdAt))
    .limit(limit);
}

/** Media library images for the photo picker, newest first. */
export function listPickableImages(limit = 200) {
  return getDb()
    .select({ id: schema.media.id, url: schema.media.url, alt: schema.media.alt })
    .from(schema.media)
    .orderBy(desc(schema.media.createdAt), asc(schema.media.id))
    .limit(limit);
}
