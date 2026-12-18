import 'server-only';
import { getProduct, listProducts } from '@site-templates/shop';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';

/*
 * Products from the database, cached for a minute so pages don't query on every visit.
 * Admin edits show up within that minute; stock is always re-checked at checkout.
 *
 * Pages using these render on request (connection()), never at build time: a deploy's
 * database changes are applied by the admin's build, which may finish after this app's,
 * so the shop's build must not depend on the database.
 */
const options = { revalidate: 60, tags: ['catalog'] };
const cachedList = unstable_cache(listProducts, ['shop:list-products'], options);
const cachedProduct = unstable_cache(getProduct, ['shop:get-product'], options);

export async function getProducts(...args: Parameters<typeof listProducts>) {
  await connection();
  return cachedList(...args);
}

export async function getProductBySlug(slug: string) {
  await connection();
  return cachedProduct(slug);
}
