/**
 * Loads sample products and shipping rates into the local development database, so the
 * shop has something to show. Only runs on an empty shop, and never on a live database.
 *   npm run db:seed
 */
import { loadRootEnv } from '@site-templates/db/load-env';
import { FEATURES } from '@site-templates/site-kit/features';

loadRootEnv();
const { getDb, schema } = await import('@site-templates/db');
const { databaseUrl, LOCAL_DATABASE_URL } = await import('@site-templates/db/env');

if (databaseUrl() !== LOCAL_DATABASE_URL) {
  console.error('Not seeding: DATABASE_URL points at a database other than the local one.');
  process.exit(1);
}

interface SampleProduct {
  slug: string;
  title: string;
  description: string;
  badge?: string;
  /** Price in cents. */
  price: number;
  compareAtPrice?: number;
  options?: { name: string; values: { label: string; swatch?: string }[] }[];
  /** Stock per variant, by variant title ("Sage / XL"); everything else gets `stock`. */
  stockFor?: Record<string, number>;
  stock?: number;
}

const sizes = { name: 'Size', values: ['S', 'M', 'L', 'XL'].map((label) => ({ label })) };

const samples: SampleProduct[] = [
  {
    slug: 'canvas-tote', title: 'Canvas Tote', price: 3800, badge: 'Bestseller', stock: 40,
    description: 'Heavyweight cotton canvas with an inside pocket. Carries a week of groceries.',
  },
  {
    slug: 'linen-shirt', title: 'Linen Shirt', price: 8900, compareAtPrice: 11000, stock: 6,
    description: 'Breathable washed linen, relaxed fit.',
    options: [{ name: 'Color', values: [{ label: 'Sage', swatch: '#a8b8a0' }, { label: 'Sand', swatch: '#d9c6a5' }] }, sizes],
    stockFor: { 'Sage / XL': 0, 'Sand / XL': 0 },
  },
  {
    slug: 'wool-beanie', title: 'Wool Beanie', price: 3200, stock: 25,
    description: 'Merino wool rib knit. Warm, never itchy.',
  },
  {
    slug: 'ceramic-mug', title: 'Ceramic Mug', price: 2400, badge: 'New', stock: 18,
    description: 'Hand-glazed stoneware, 12 oz. Dishwasher safe.',
  },
  {
    slug: 'leather-wallet', title: 'Leather Wallet', price: 6500, stock: 0,
    description: 'Vegetable-tanned leather that darkens with use.',
  },
  {
    slug: 'cotton-socks', title: 'Cotton Socks (3 pack)', price: 1800, stock: 30,
    description: 'Organic cotton, reinforced heel and toe.', options: [sizes],
  },
];

/** Every combination of option values: [[Sage, S], [Sage, M], …]. */
function combinations<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, list) => acc.flatMap((combo) => list.map((item) => [...combo, item])), [[]]);
}

const db = getDb();
const [existing] = await db.select({ id: schema.products.id }).from(schema.products).limit(1);
if (existing) {
  console.log('The shop already has products: nothing to do.');
  process.exit(0);
}

await db.transaction(async (tx) => {
  for (const [index, sample] of samples.entries()) {
    const [product] = await tx
      .insert(schema.products)
      .values({
        slug: sample.slug,
        title: sample.title,
        description: sample.description,
        badge: sample.badge,
        vendor: 'Goods & Co.',
        status: 'active',
        // Newest first on the storefront, so stagger creation times to keep this order.
        createdAt: new Date(Date.now() - index * 60_000),
      })
      .returning();

    const options = [];
    for (const [position, option] of (sample.options ?? []).entries()) {
      const [row] = await tx.insert(schema.productOptions).values({ productId: product!.id, name: option.name, position }).returning();
      const values = await tx
        .insert(schema.optionValues)
        .values(option.values.map((v, i) => ({ optionId: row!.id, label: v.label, swatch: v.swatch, position: i })))
        .returning();
      options.push(values);
    }

    for (const [position, combo] of combinations(options).entries()) {
      const title = combo.map((v) => v.label).join(' / ');
      const stock = sample.stockFor?.[title] ?? sample.stock ?? 0;
      const [variant] = await tx
        .insert(schema.variants)
        .values({ productId: product!.id, price: sample.price, compareAtPrice: sample.compareAtPrice, stock, position })
        .returning();
      if (combo.length) {
        await tx.insert(schema.variantOptionValues).values(combo.map((v) => ({ variantId: variant!.id, optionValueId: v.id })));
      }
      if (stock > 0) {
        await tx.insert(schema.stockMovements).values({ variantId: variant!.id, change: stock, reason: 'restock', note: 'Sample data' });
      }
    }

    // The sample photos are files in the shop app (apps/ecommerce/public/products).
    const photos = [
      { file: `${sample.slug}.svg`, alt: sample.title },
      { file: `${sample.slug}-alt.svg`, alt: `${sample.title}, another view` },
    ];
    for (const [position, photo] of photos.entries()) {
      const [item] = await tx
        .insert(schema.media)
        .values({
          url: `${FEATURES.shop.path}/products/${photo.file}`,
          pathname: `sample/${photo.file}`,
          alt: photo.alt,
          contentType: 'image/svg+xml',
          size: 0,
          width: 800,
          height: 800,
        })
        .returning();
      await tx.insert(schema.productImages).values({ productId: product!.id, mediaId: item!.id, position });
    }
  }

  await tx.insert(schema.shippingRates).values([
    { name: 'Standard', amount: 800, freeOver: 7500, minDays: 3, maxDays: 5, position: 0 },
    { name: 'Express', amount: 2000, minDays: 1, maxDays: 2, position: 1 },
  ]);
  await tx.insert(schema.settings).values({ id: 1, shipToCountries: ['US'] }).onConflictDoNothing();
});

console.log(`Added ${samples.length} sample products and 2 shipping rates.`);
process.exit(0);
