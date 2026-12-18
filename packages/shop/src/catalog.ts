import { and, count, eq, getDb, schema, type SQL } from '@site-templates/db';
import type { CatalogProduct, CatalogVariant } from './product';

/*
 * The storefront's view of products: only active products, only what shoppers see.
 * Prices are cents. Stock counts stay private: shoppers only see whether a variant is
 * available.
 */

/** Products with everything the storefront shows, in display order. */
const findProducts = (where: SQL | undefined, { limit, offset = 0 }: { limit: number; offset?: number }) =>
  getDb().query.products.findMany({
    where,
    with: {
      options: { orderBy: (t, { asc }) => [asc(t.position)], with: { values: { orderBy: (t, { asc }) => [asc(t.position)] } } },
      variants: { orderBy: (t, { asc }) => [asc(t.position)], with: { optionValues: true } },
      images: { orderBy: (t, { asc }) => [asc(t.position)], with: { media: true } },
    },
    orderBy: (t, { desc }) => [desc(t.createdAt)],
    limit,
    offset,
  });

type Row = Awaited<ReturnType<typeof findProducts>>[number];

function toCatalogProduct(row: Row): CatalogProduct {
  const optionOrder = row.options.flatMap((o) => o.values.map((v) => v.id));
  const variants: CatalogVariant[] = row.variants.map((v) => ({
    id: v.id,
    price: v.price,
    compareAtPrice: v.compareAtPrice && v.compareAtPrice > v.price ? v.compareAtPrice : undefined,
    available: !v.trackStock || v.stock > 0,
    optionValueIds: v.optionValues
      .map((ov) => ov.optionValueId)
      .sort((a, b) => optionOrder.indexOf(a) - optionOrder.indexOf(b)),
  }));
  const cheapest = variants.reduce<CatalogVariant | undefined>((min, v) => (!min || v.price < min.price ? v : min), undefined);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    vendor: row.vendor ?? undefined,
    badge: row.badge ?? undefined,
    seoTitle: row.seoTitle ?? undefined,
    seoDescription: row.seoDescription ?? undefined,
    images: row.images.map((image) => ({
      src: image.media.url,
      alt: image.media.alt || row.title,
      width: image.media.width ?? undefined,
      height: image.media.height ?? undefined,
      variantId: image.variantId ?? undefined,
    })),
    options: row.options.map((o) => ({
      id: o.id,
      name: o.name,
      values: o.values.map((v) => ({ id: v.id, label: v.label, swatch: v.swatch ?? undefined })),
    })),
    variants,
    price: cheapest?.price ?? 0,
    compareAtPrice: cheapest?.compareAtPrice,
    priceVaries: new Set(variants.map((v) => v.price)).size > 1,
    soldOut: !variants.some((v) => v.available),
  };
}

const active = eq(schema.products.status, 'active');

/** Active products, newest first, a page at a time (page from 1), with how many pages there are. */
export async function listProducts({ page = 1, pageSize = 24 } = {}) {
  const [rows, [total]] = await Promise.all([
    findProducts(active, { limit: pageSize, offset: (Math.max(1, page) - 1) * pageSize }),
    getDb().select({ n: count() }).from(schema.products).where(active),
  ]);
  return { products: rows.map(toCatalogProduct), pageCount: Math.max(1, Math.ceil((total?.n ?? 0) / pageSize)) };
}

/** An active product by its URL name, or undefined. */
export async function getProduct(slug: string): Promise<CatalogProduct | undefined> {
  const [row] = await findProducts(and(active, eq(schema.products.slug, slug)), { limit: 1 });
  return row ? toCatalogProduct(row) : undefined;
}
